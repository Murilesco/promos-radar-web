import 'server-only'
import nodemailer from 'nodemailer'
import PDFDocument from 'pdfkit'
import { formatarData, formatarDataHora, formatarPreco } from './formatar'
import { resumirHistorico, type ResumoHistorico } from './historico'

export interface AnuncioDoEmail {
  produto: string | null
  preco: number | null
  data_criacao: string | null
  link: string | null
  loja_nome: string | null
}

const AVALIACAO: Record<NonNullable<ResumoHistorico['avaliacao']>, string> = {
  abaixo: 'abaixo do preço comum',
  na_media: 'na média',
  acima: 'acima do preço comum',
}

/** Linhas do resumo (como o topo da página do produto); vazio sem nenhuma oferta com preço. */
export function linhasDoResumo(anuncios: AnuncioDoEmail[]): string[] {
  const r = resumirHistorico(anuncios)
  if (!r) return []
  const loja = (nome: string | null) => (nome ? ` (${nome})` : '')
  const linhas = [
    `Menor preço já visto: ${formatarPreco(r.menor.preco)} em ${formatarData(r.menor.data_criacao)}${loja(r.menor.loja_nome)}`,
    `Último preço visto: ${formatarPreco(r.ultimo.preco)} em ${formatarData(r.ultimo.data_criacao)}${loja(r.ultimo.loja_nome)}`,
    `Preço comum (mediana): ${formatarPreco(r.mediana)}`,
  ]
  if (r.avaliacao) linhas.push(`O último preço está ${AVALIACAO[r.avaliacao]}.`)
  linhas.push(`${anuncios.length} oferta${anuncios.length === 1 ? '' : 's'} no histórico.`)
  return linhas
}

/** PDF com o histórico, montado em memória (a função na Vercel não tem disco gravável). */
export function gerarPdf(termo: string, anuncios: AnuncioDoEmail[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40 })
    const partes: Buffer[] = []
    doc.on('data', (p: Buffer) => partes.push(p))
    doc.on('end', () => resolve(Buffer.concat(partes)))
    doc.on('error', reject)
    doc.fontSize(16).text(`Histórico de preço — ${termo}`, { underline: true })
    doc.moveDown()
    if (anuncios.length === 0) {
      doc.fontSize(11).text('Nenhum anúncio encontrado ainda. Os novos aparecem aqui conforme chegarem.')
    } else {
      doc.fontSize(11)
      for (const l of linhasDoResumo(anuncios)) doc.text(l)
      doc.moveDown()
      doc.fontSize(13).text('Ofertas (mais recentes primeiro)')
      doc.moveDown(0.5)
      anuncios.forEach((a, i) => {
        doc.fontSize(11).text(`${i + 1}. ${formatarPreco(a.preco)} · ${formatarDataHora(a.data_criacao)}${a.loja_nome ? ` · ${a.loja_nome}` : ''}`)
        doc.fontSize(9).text(`${a.produto ?? 'Produto sem nome'}${a.link ? `\n${a.link}` : ''}`, { indent: 14 })
        doc.moveDown(0.5)
      })
    }
    doc.end()
  })
}

export function montarCorpo(termo: string, anuncios: AnuncioDoEmail[], urlSite: string): string {
  if (anuncios.length === 0) {
    return `Olá!\n\nSeu alerta para "${termo}" foi criado.\n\nNenhum anúncio encontrado ainda. Avisamos quando aparecer.\n\nAcesse: ${urlSite}`
  }
  const ofertas = anuncios.slice(0, 10)
    .map((a) => `- ${formatarPreco(a.preco)} em ${formatarData(a.data_criacao)}${a.loja_nome ? ` (${a.loja_nome})` : ''}${a.link ? ` — ${a.link}` : ''}`)
    .join('\n')
  const historico = `${urlSite.replace(/\/$/, '')}/produto/${encodeURIComponent(termo)}`
  return `Olá!\n\nSeu alerta para "${termo}" foi criado.\n\n${linhasDoResumo(anuncios).join('\n')}\n\nOfertas mais recentes:\n${ofertas}\n\nO histórico completo está no PDF em anexo e no site: ${historico}`
}

/** Envia pelo Gmail configurado (GMAIL_USUARIO / GMAIL_SENHA_APP). Lança erro se não houver configuração. */
export async function enviarEmailAlerta(args: { para: string; termo: string; anuncios: AnuncioDoEmail[]; urlSite: string }) {
  const usuario = process.env.GMAIL_USUARIO
  const senha = process.env.GMAIL_SENHA_APP
  if (!usuario || !senha) throw new Error('Envio de e-mail não configurado (GMAIL_USUARIO/GMAIL_SENHA_APP).')
  const pdf = await gerarPdf(args.termo, args.anuncios)
  const transporte = nodemailer.createTransport({ service: 'gmail', auth: { user: usuario, pass: senha } })
  await transporte.sendMail({
    from: usuario,
    to: args.para,
    subject: `Alerta criado: ${args.termo}`,
    text: montarCorpo(args.termo, args.anuncios, args.urlSite),
    attachments: [{ filename: `historico-${args.termo.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.pdf`, content: pdf }],
  })
}
