import 'server-only'
import nodemailer from 'nodemailer'
import PDFDocument from 'pdfkit'
import { formatarDataHora, formatarPreco } from './formatar'

export interface AnuncioDoEmail {
  produto: string | null
  preco: number | null
  data_criacao: string | null
  link: string | null
}

/** PDF com o histórico, montado em memória (a função na Vercel não tem disco gravável). */
export function gerarPdf(termo: string, anuncios: AnuncioDoEmail[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40 })
    const partes: Buffer[] = []
    doc.on('data', (p: Buffer) => partes.push(p))
    doc.on('end', () => resolve(Buffer.concat(partes)))
    doc.on('error', reject)
    doc.fontSize(16).text(`Histórico de anúncios — ${termo}`, { underline: true })
    doc.moveDown()
    if (anuncios.length === 0) {
      doc.fontSize(11).text('Nenhum anúncio encontrado ainda. Os novos aparecem aqui conforme chegarem.')
    } else {
      anuncios.forEach((a, i) => {
        doc.fontSize(11).text(`${i + 1}. ${a.produto ?? 'Produto sem nome'}\n   ${formatarPreco(a.preco)} | ${formatarDataHora(a.data_criacao)}\n   ${a.link ?? ''}`)
        doc.moveDown(0.5)
      })
    }
    doc.end()
  })
}

export function montarCorpo(termo: string, anuncios: AnuncioDoEmail[], urlSite: string): string {
  const linhas = anuncios.length
    ? anuncios.slice(0, 20).map((a) => `- ${a.produto ?? 'Produto sem nome'} — ${formatarPreco(a.preco)}${a.link ? ` — ${a.link}` : ''}`).join('\n')
    : 'Nenhum anúncio encontrado ainda. Avisamos quando aparecer.'
  return `Olá!\n\nSeu alerta para "${termo}" foi criado.\n\nAnúncios encontrados até agora:\n${linhas}\n\nA lista completa está no PDF em anexo.\n\nAcesse: ${urlSite}`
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
