import 'server-only'
import nodemailer from 'nodemailer'
import { descontoPercentual, formatarData, formatarPreco, linkSeguro } from './formatar'
import { resumirHistorico, type ResumoHistorico } from './historico'
import { gerarPdfHistorico, nomeDoProduto, type OfertaDoPdf } from './pdf-historico'

export type AnuncioDoEmail = OfertaDoPdf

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

export const paginaDoHistorico = (urlSite: string, termo: string) => `${urlSite.replace(/\/$/, '')}/produto/${encodeURIComponent(termo)}`

/** Versão em texto puro (leitor de e-mail sem HTML). */
export function montarCorpo(termo: string, anuncios: AnuncioDoEmail[], urlSite: string): string {
  if (anuncios.length === 0) {
    return `Olá!\n\nSeu alerta para "${termo}" foi criado.\n\nNenhum anúncio encontrado ainda. Avisamos quando aparecer.\n\nAcesse: ${urlSite}`
  }
  const ofertas = anuncios.slice(0, 10)
    .map((a) => `- ${formatarPreco(a.preco)} em ${formatarData(a.data_criacao)}${a.loja_nome ? ` (${a.loja_nome})` : ''}${a.link ? ` — ${a.link}` : ''}`)
    .join('\n')
  return `Olá!\n\nSeu alerta para "${termo}" foi criado.\n\n${nomeDoProduto(termo, anuncios)}\n\n${linhasDoResumo(anuncios).join('\n')}\n\nOfertas mais recentes:\n${ofertas}\n\nO histórico completo, com o gráfico, está no PDF em anexo e no site: ${paginaDoHistorico(urlSite, termo)}`
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Versão formatada: o topo da página do produto (nome, menor preço em destaque) e as ofertas com «Abrir oferta». */
export function montarHtml(termo: string, anuncios: AnuncioDoEmail[], urlSite: string): string {
  const pagina = esc(paginaDoHistorico(urlSite, termo))
  const r = resumirHistorico(anuncios)
  const casca = (miolo: string) => `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 0"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden">
<tr><td style="background:#00843d;padding:14px 24px;color:#ffffff;font-size:18px;font-weight:bold">Promos Radar</td></tr>
${miolo}
<tr><td style="padding:16px 24px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b">Você recebeu este e-mail porque criou o alerta «${esc(termo)}» no Promos Radar.</td></tr>
</table></td></tr></table></body></html>`
  if (!r) {
    return casca(`<tr><td style="padding:24px"><p style="margin:0 0 8px;font-size:16px">Seu alerta para <b>«${esc(termo)}»</b> foi criado.</p>
<p style="margin:0;color:#64748b">Nenhuma oferta encontrada ainda. Avisamos por e-mail quando aparecer.</p></td></tr>`)
  }
  const loja = (l: string | null) => (l ? ` · ${esc(l)}` : '')
  const avaliacao = r.avaliacao ? `<p style="margin:12px 0 0"><span style="display:inline-block;background:#f1f5f9;border-radius:999px;padding:4px 10px;font-size:12px;font-weight:bold;color:#334155">Último preço ${esc(AVALIACAO[r.avaliacao])}</span></p>` : ''
  const linhas = anuncios.slice(0, 10).map((o) => {
    const link = linkSeguro(o.link)
    const desconto = descontoPercentual(o.preco, o.preco_de)
    const melhor = o.preco === r.menor.preco && o.data_criacao === r.menor.data_criacao
    return `<tr><td style="padding:10px 0;border-top:1px solid #e2e8f0">
<div style="font-size:13px;font-weight:bold">${esc(o.loja_nome ?? 'Loja não identificada')}<span style="font-weight:normal;color:#64748b"> · ${esc(formatarData(o.data_criacao))}</span>${melhor ? ' <span style="color:#00843d;font-size:11px">MENOR PREÇO JÁ VISTO</span>' : ''}</div>
<div style="font-size:18px;font-weight:bold;color:${melhor ? '#00843d' : '#0f172a'}">${esc(formatarPreco(o.preco))}${desconto ? ` <span style="font-size:12px;font-weight:normal;color:#64748b;text-decoration:line-through">${esc(formatarPreco(o.preco_de))}</span> <span style="font-size:12px;color:#dc2626">-${desconto}%</span>` : ''}</div>
</td><td align="right" style="padding:10px 0;border-top:1px solid #e2e8f0">${link ? `<a href="${esc(link)}" style="display:inline-block;background:${melhor ? '#00843d' : '#ffffff'};color:${melhor ? '#ffffff' : '#0f172a'};border:1px solid ${melhor ? '#00843d' : '#cbd5e1'};border-radius:8px;padding:8px 14px;font-size:13px;font-weight:bold;text-decoration:none">Abrir oferta</a>` : ''}</td></tr>`
  }).join('')
  return casca(`<tr><td style="padding:24px 24px 8px">
<p style="margin:0 0 4px;font-size:13px;color:#64748b">Seu alerta para «${esc(termo)}» foi criado. Este é o histórico de preço até agora:</p>
<p style="margin:0 0 16px;font-size:18px;font-weight:bold">${esc(nomeDoProduto(termo, anuncios))}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td valign="top"><div style="font-size:12px;color:#64748b">Menor preço já visto</div><div style="font-size:26px;font-weight:bold;color:#00843d">${esc(formatarPreco(r.menor.preco))}</div><div style="font-size:12px;color:#64748b">em ${esc(formatarData(r.menor.data_criacao))}${loja(r.menor.loja_nome)}</div></td>
<td valign="top"><div style="font-size:12px;color:#64748b">Último preço visto</div><div style="font-size:18px;font-weight:bold">${esc(formatarPreco(r.ultimo.preco))}</div><div style="font-size:12px;color:#64748b">em ${esc(formatarData(r.ultimo.data_criacao))}</div></td>
<td valign="top"><div style="font-size:12px;color:#64748b">Preço comum</div><div style="font-size:18px;font-weight:bold">${esc(formatarPreco(r.mediana))}</div></td>
</tr></table>${avaliacao}
<p style="margin:20px 0 4px;font-size:15px;font-weight:bold">Ofertas mais recentes</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${linhas}</table>
<p style="margin:20px 0 8px"><a href="${pagina}" style="display:inline-block;background:#00843d;color:#ffffff;border-radius:8px;padding:10px 18px;font-weight:bold;text-decoration:none">Ver gráfico e histórico completo</a></p>
<p style="margin:0 0 8px;font-size:12px;color:#64748b">O PDF em anexo traz o gráfico e todas as ${anuncios.length} ofertas.</p>
</td></tr>`)
}

/** Envia pelo Gmail configurado (GMAIL_USUARIO / GMAIL_SENHA_APP). Lança erro se não houver configuração. */
export async function enviarEmailAlerta(args: { para: string; termo: string; anuncios: AnuncioDoEmail[]; urlSite: string }) {
  const usuario = process.env.GMAIL_USUARIO
  const senha = process.env.GMAIL_SENHA_APP
  if (!usuario || !senha) throw new Error('Envio de e-mail não configurado (GMAIL_USUARIO/GMAIL_SENHA_APP).')
  const pdf = await gerarPdfHistorico(args.termo, args.anuncios, paginaDoHistorico(args.urlSite, args.termo))
  const transporte = nodemailer.createTransport({ service: 'gmail', auth: { user: usuario, pass: senha } })
  await transporte.sendMail({
    from: { name: 'Promos Radar', address: usuario },
    to: args.para,
    subject: `Alerta criado: ${args.termo}`,
    text: montarCorpo(args.termo, args.anuncios, args.urlSite),
    html: montarHtml(args.termo, args.anuncios, args.urlSite),
    attachments: [{ filename: `historico-${args.termo.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.pdf`, content: pdf }],
  })
}
