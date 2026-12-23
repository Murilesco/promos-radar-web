/** Formatação de preço, tempo e link para as telas de promoções (pt-BR, fuso do negócio). */

const FUSO = 'America/Sao_Paulo'
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const dataHora = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO, day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit',
})

export function formatarPreco(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || !Number.isFinite(valor)) return '—'
  return moeda.format(valor)
}

/** «agora», «há 5h», «há 3d», «há 2 meses», «há 1 ano». `agora` é parâmetro para o teste não depender do relógio. */
export function formatarTempo(iso: string | null | undefined, agora: number = Date.now()): string {
  if (!iso) return ''
  const momento = new Date(iso).getTime()
  if (Number.isNaN(momento)) return ''
  const horas = Math.floor((agora - momento) / 3_600_000)
  if (horas < 1) return 'agora'
  if (horas < 24) return `há ${horas}h`
  const dias = Math.floor(horas / 24)
  if (dias < 30) return `há ${dias}d`
  const meses = Math.floor(dias / 30.44)
  if (meses < 12) return `há ${meses} ${meses === 1 ? 'mês' : 'meses'}`
  const anos = Math.floor(dias / 365.25)
  return `há ${anos} ano${anos === 1 ? '' : 's'}`
}

const mesAno = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, month: 'short', year: 'numeric' })

/** «mai/2025»: quando a oferta foi vista, curto o bastante para o card. */
export function formatarMesAno(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const partes = mesAno.formatToParts(d)
  const mes = (partes.find((x) => x.type === 'month')?.value ?? '').replace('.', '')
  return `${mes}/${partes.find((x) => x.type === 'year')?.value ?? ''}`
}

const data = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', year: 'numeric' })

/** «24/11/2026», no fuso do negócio. */
export function formatarData(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : data.format(d)
}

export function formatarDataHora(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : dataHora.format(d)
}

/** Percentual de desconto inteiro, ou null quando não há «preço de» maior que o preço. */
export function descontoPercentual(preco: number | null, precoDe: number | null): number | null {
  if (!preco || !precoDe || precoDe <= preco) return null
  return Math.round(((precoDe - preco) / precoDe) * 100)
}

/** Preço digitado: «1.299,90» ou «1299.90» → 1299.9; vazio → null; inválido, zero ou negativo → NaN. */
export function lerPreco(texto: string): number | null {
  const t = texto.trim()
  if (!t) return null
  const normalizado = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t
  const n = Number(normalizado)
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : Number.NaN
}

/**
 * Link de loja seguro para usar em href: só http(s), sem os «**» que o parser deixa no fim.
 * Qualquer outra coisa (javascript:, data:, texto solto) vira null.
 */
export function linkSeguro(link: string | null | undefined): string | null {
  if (!link) return null
  const limpo = link.replace(/\*+$/g, '').trim()
  try {
    const url = new URL(limpo)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null
  } catch {
    return null
  }
}
