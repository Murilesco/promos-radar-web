import { describe, expect, it } from 'vitest'
import { serieMenorPrecoPorDia } from './historico'

const agora = Date.parse('2026-12-14T15:00:00Z')

describe('serieMenorPrecoPorDia', () => {
  it('fica com o menor preço de cada dia, em ordem de data', () => {
    const serie = serieMenorPrecoPorDia([
      { preco: 120, data_criacao: '2026-12-13T12:00:00Z' },
      { preco: 100, data_criacao: '2026-12-13T18:00:00Z' },
      { preco: 90, data_criacao: '2026-12-12T12:00:00Z' },
    ], null, agora)
    expect(serie).toEqual([{ dia: '2026-12-12', menor: 90 }, { dia: '2026-12-13', menor: 100 }])
  })
  it('usa o dia do Brasil: 23h de Brasília não cai no dia seguinte', () => {
    // 2026-12-14T01:30Z = 13/12 às 22h30 em São Paulo
    expect(serieMenorPrecoPorDia([{ preco: 50, data_criacao: '2026-12-14T01:30:00Z' }], null, agora)[0]?.dia).toBe('2026-12-13')
  })
  it('respeita o período e ignora preço vazio ou zero', () => {
    const serie = serieMenorPrecoPorDia([
      { preco: 10, data_criacao: '2026-11-01T12:00:00Z' },
      { preco: 0, data_criacao: '2026-12-13T12:00:00Z' },
      { preco: null, data_criacao: '2026-12-13T12:00:00Z' },
      { preco: 30, data_criacao: '2026-12-13T12:00:00Z' },
    ], 7, agora)
    expect(serie).toEqual([{ dia: '2026-12-13', menor: 30 }])
  })
})
