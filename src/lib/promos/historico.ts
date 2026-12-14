import { diaLocal } from '@/lib/datas'
import type { Oferta } from './tipos'

export interface PontoHistorico {
  /** 'YYYY-MM-DD' no fuso do negócio */
  dia: string
  menor: number
}

/**
 * Menor preço por dia (fuso do negócio), do mais antigo ao mais novo, só dos últimos `dias` (null = tudo).
 * Um ponto por dia deixa o gráfico legível mesmo com centenas de ofertas no mesmo dia.
 */
export function serieMenorPrecoPorDia(ofertas: Pick<Oferta, 'preco' | 'data_criacao'>[], dias: number | null, agora: number = Date.now()): PontoHistorico[] {
  const limite = dias === null ? -Infinity : agora - dias * 86_400_000
  const porDia = new Map<string, number>()
  for (const o of ofertas) {
    if (o.preco === null || o.preco <= 0 || !o.data_criacao) continue
    const t = new Date(o.data_criacao).getTime()
    if (Number.isNaN(t) || t < limite) continue
    const dia = diaLocal(t)
    const atual = porDia.get(dia)
    if (atual === undefined || o.preco < atual) porDia.set(dia, o.preco)
  }
  return [...porDia.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([dia, menor]) => ({ dia, menor }))
}
