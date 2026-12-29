import { describe, expect, it } from 'vitest'
import { ehComboOuAcessorio, resumirHistorico, semPrecoImpossivel, serieMenorPrecoPorDia } from './historico'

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

describe('resumirHistorico', () => {
  const o = (preco: number | null, data_criacao: string, loja_nome = 'Loja') => ({ preco, data_criacao, loja_nome })
  it('sem oferta com preço, não há resumo', () => {
    expect(resumirHistorico([])).toBeNull()
    expect(resumirHistorico([o(null, '2026-12-10T12:00:00Z')])).toBeNull()
  })
  it('acha o menor (com data e loja), o último e a mediana', () => {
    const r = resumirHistorico([
      o(200, '2026-12-10T12:00:00Z', 'A'),
      o(100, '2025-05-01T12:00:00Z', 'B'),
      o(150, '2026-06-01T12:00:00Z', 'C'),
    ])!
    expect(r.menor).toEqual({ preco: 100, data_criacao: '2025-05-01T12:00:00Z', loja_nome: 'B' })
    expect(r.ultimo.preco).toBe(200)
    expect(r.mediana).toBe(150)
    expect(r.avaliacao).toBe('acima')
  })
  it('último preço bem abaixo do normal = abaixo; perto da mediana = na média', () => {
    const base = [o(100, '2026-01-01T12:00:00Z'), o(100, '2026-02-01T12:00:00Z'), o(110, '2026-03-01T12:00:00Z')]
    expect(resumirHistorico([...base, o(80, '2026-12-01T12:00:00Z')])!.avaliacao).toBe('abaixo')
    expect(resumirHistorico([...base, o(103, '2026-12-01T12:00:00Z')])!.avaliacao).toBe('na_media')
  })
  it('com menos de 3 ofertas não julga', () => {
    expect(resumirHistorico([o(100, '2026-01-01T12:00:00Z'), o(50, '2026-02-01T12:00:00Z')])!.avaliacao).toBeNull()
  })
  it('no empate de menor preço, fica a data mais recente', () => {
    const r = resumirHistorico([o(90, '2025-01-01T12:00:00Z', 'Velha'), o(90, '2026-01-01T12:00:00Z', 'Nova')])!
    expect(r.menor.loja_nome).toBe('Nova')
  })
})

describe('ehComboOuAcessorio', () => {
  it('combo com TV e acessório ficam de fora', () => {
    expect(ehComboOuAcessorio('Smart Tv 77" Samsung OLED S90H + Soundbar Samsung Q990H 11.1.4', 'q990h')).toBe(true)
    expect(ehComboOuAcessorio('Combo Samsung Smart TV 65" + Soundbar HW-Q990C', 'q990c')).toBe(true)
    expect(ehComboOuAcessorio('Controle remoto para Samsung Sound Bar HW-Q990H', 'q990h')).toBe(true)
  })
  it('o produto sozinho conta', () => {
    expect(ehComboOuAcessorio('(Lançamento 2026) Soundbar Samsung Q990H com 11.1.4 canais', 'q990h')).toBe(false)
  })
  it('se a busca pede o acessório, ele conta', () => {
    expect(ehComboOuAcessorio('Controle remoto para Samsung Sound Bar HW-Q990H', 'controle q990h')).toBe(false)
  })
})

describe('semPrecoImpossivel', () => {
  const o = (preco: number | null) => ({ preco })

  it('tira a oferta lida errado bem abaixo do preço comum (R$ 0,01 numa mala de R$ 440)', () => {
    expect(semPrecoImpossivel([o(439.9), o(0.01), o(450), o(420)]).map((x) => x.preco)).toEqual([439.9, 450, 420])
  })

  it('tira oferta abaixo de R$ 5 mesmo quando todas são baixas (preço da unidade, frete)', () => {
    expect(semPrecoImpossivel([o(1), o(1.04), o(0.99)])).toEqual([])
  })

  it('mantém desconto forte de verdade (até 75% abaixo do preço comum) e oferta sem preço', () => {
    expect(semPrecoImpossivel([o(100), o(110), o(30), o(null)]).map((x) => x.preco)).toEqual([100, 110, 30, null])
  })

  it('lista vazia ou sem preço volta igual', () => {
    expect(semPrecoImpossivel([])).toEqual([])
    expect(semPrecoImpossivel([o(null)])).toEqual([o(null)])
  })
})
