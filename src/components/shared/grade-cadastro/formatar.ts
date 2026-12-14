/** Formatadores das células da Grade de cadastros (sem React). */

/** 'YYYY-MM-DD' (ou ISO com hora) → 'DD/MM/AAAA'. Vazio → ''. Sem fuso: a data do banco é a data. */
export function dataBr(v: unknown): string {
  if (typeof v !== 'string' || v.length < 10) return ''
  const [a, m, d] = v.slice(0, 10).split('-')
  return a && m && d ? `${d}/${m}/${a}` : ''
}

/** ISO com hora → 'DD/MM/AAAA HH:MM' no horário local. */
export function dataHoraBr(v: unknown): string {
  if (typeof v !== 'string' || !v) return ''
  const dt = new Date(v)
  if (Number.isNaN(dt.getTime())) return ''
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(dt.getDate())}/${p(dt.getMonth() + 1)}/${dt.getFullYear()} ${p(dt.getHours())}:${p(dt.getMinutes())}`
}

export function numeroBr(v: unknown, casas = 0): string {
  if (v === null || v === undefined || v === '') return ''
  const n = Number(v)
  if (!Number.isFinite(n)) return ''
  return n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
}

export function simNao(v: unknown): string {
  if (v === null || v === undefined) return ''
  return v ? 'Sim' : 'Não'
}

export function texto(v: unknown): string {
  if (v === null || v === undefined) return ''
  return String(v)
}

/** Rótulo de um mapa; sem rótulo, devolve o próprio valor. */
export function rotulo(mapa: Record<string, string>, v: unknown): string {
  if (v === null || v === undefined || v === '') return ''
  return mapa[String(v)] ?? String(v)
}

/** Opções de filtro/lote a partir de um mapa de rótulos. */
export function opcoesDe(mapa: Record<string, string>): { value: string; label: string }[] {
  return Object.entries(mapa).map(([value, label]) => ({ value, label }))
}
