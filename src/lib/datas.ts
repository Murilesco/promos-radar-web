/**
 * Dia do calendário no fuso do negócio. `new Date().toISOString().slice(0, 10)` dá o dia em UTC:
 * no Brasil, tudo que acontece depois das 21h cai no dia seguinte (a regra do lint barra esse jeito).
 * Troque FUSO se o projeto for de outro lugar.
 */
const FUSO = 'America/Sao_Paulo'

const formatoDia = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' })

/** 'YYYY-MM-DD' do momento no fuso do negócio. */
export function diaLocal(momento: Date | number = Date.now()): string {
  return formatoDia.format(momento)
}

/** 'YYYY-MM-DD' de hoje no fuso do negócio. */
export function hoje(): string {
  return diaLocal()
}

/** Soma (ou subtrai) dias a um 'YYYY-MM-DD', sem depender de fuso nem de horário de verão. */
export function somarDias(dia: string, dias: number): string {
  const [a, m, d] = dia.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10) // eslint-disable-line no-restricted-syntax -- data em UTC puro, sem hora
}
