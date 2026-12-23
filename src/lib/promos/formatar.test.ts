import { describe, expect, it } from 'vitest'
import { descontoPercentual, formatarData, formatarMesAno, formatarPreco, formatarTempo, lerPreco, linkSeguro } from './formatar'

describe('lerPreco', () => {
  it('aceita o jeito brasileiro e o com ponto', () => {
    expect(lerPreco('1.299,90')).toBe(1299.9)
    expect(lerPreco('1299.90')).toBe(1299.9)
    expect(lerPreco('50')).toBe(50)
  })
  it('vazio = sem limite', () => expect(lerPreco('  ')).toBeNull())
  it('texto, zero ou negativo é inválido', () => {
    expect(lerPreco('abc')).toBeNaN()
    expect(lerPreco('0')).toBeNaN()
    expect(lerPreco('-5')).toBeNaN()
  })
})

describe('formatarPreco', () => {
  it('formata em reais', () => {
    expect(formatarPreco(1234.5).replace(/\s/g, ' ')).toBe('R$ 1.234,50')
  })
  it('sem valor vira travessão', () => {
    expect(formatarPreco(null)).toBe('—')
    expect(formatarPreco(Infinity)).toBe('—')
  })
})

describe('formatarTempo', () => {
  const agora = Date.parse('2026-12-14T12:00:00Z')
  it('menos de 1 hora = agora', () => expect(formatarTempo('2026-12-14T11:30:00Z', agora)).toBe('agora'))
  it('horas', () => expect(formatarTempo('2026-12-14T07:00:00Z', agora)).toBe('há 5h'))
  it('dias', () => expect(formatarTempo('2026-12-11T12:00:00Z', agora)).toBe('há 3d'))
  it('data inválida não quebra', () => expect(formatarTempo('lixo', agora)).toBe(''))
  it('meses, no singular e no plural', () => {
    expect(formatarTempo('2026-11-10T12:00:00Z', agora)).toBe('há 1 mês')
    expect(formatarTempo('2026-08-14T12:00:00Z', agora)).toBe('há 4 meses')
  })
  it('anos: «há 1158d» vira «há 3 anos»', () => {
    expect(formatarTempo('2025-10-01T12:00:00Z', agora)).toBe('há 1 ano')
    expect(formatarTempo('2023-10-12T12:00:00Z', agora)).toBe('há 3 anos')
  })
})

describe('formatarMesAno', () => {
  it('mês curto e ano, no fuso do Brasil', () => {
    expect(formatarMesAno('2025-05-20T12:00:00Z')).toBe('mai/2025')
    // 01/06 às 01h UTC ainda é 31/05 em Brasília
    expect(formatarMesAno('2025-06-01T01:00:00Z')).toBe('mai/2025')
  })
  it('sem data ou inválida, vazio', () => {
    expect(formatarMesAno(null)).toBe('')
    expect(formatarMesAno('lixo')).toBe('')
  })
})

describe('descontoPercentual', () => {
  it('calcula o desconto', () => expect(descontoPercentual(75, 100)).toBe(25))
  it('sem «preço de» maior, não há desconto', () => {
    expect(descontoPercentual(100, 100)).toBeNull()
    expect(descontoPercentual(100, null)).toBeNull()
  })
})

describe('linkSeguro', () => {
  it('tira os asteriscos do fim', () => expect(linkSeguro('https://loja.com/p**')).toBe('https://loja.com/p'))
  it('recusa javascript: e data:', () => {
    expect(linkSeguro('javascript:alert(1)')).toBeNull()
    expect(linkSeguro('data:text/html,oi')).toBeNull()
  })
  it('recusa texto que não é endereço', () => expect(linkSeguro('loja.com')).toBeNull())
})

describe('formatarData', () => {
  it('dia/mês/ano no fuso do Brasil', () => expect(formatarData('2026-11-25T02:00:00Z')).toBe('24/11/2026'))
  it('sem data, travessão', () => expect(formatarData(null)).toBe('—'))
})
