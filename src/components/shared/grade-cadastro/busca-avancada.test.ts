import { describe, expect, it } from 'vitest'
import { avancadaDaUrl, avancadaParaUrl, condicaoParaPostgrest, expressoesAvancadas, type GradeCampoAvancado } from './busca-avancada'

const campos: GradeCampoAvancado[] = [
  { id: 'nome', label: 'Nome', campo: 'nome', tipo: 'texto' },
  { id: 'qtd', label: 'Qtd', campo: 'quantidade', tipo: 'numero' },
  { id: 'criado', label: 'Criado', campo: 'created_at', tipo: 'data' },
  { id: 'status', label: 'Status', campo: 'status', tipo: 'opcoes', opcoes: [{ value: 'ativo', label: 'Ativo' }] },
]

describe('condicaoParaPostgrest', () => {
  it('monta por tipo', () => {
    expect(condicaoParaPostgrest({ campo: 'nome', op: 'contem', valor: 'hal' }, campos)).toBe('nome.ilike.*hal*')
    expect(condicaoParaPostgrest({ campo: 'qtd', op: 'maiorIgual', valor: '5' }, campos)).toBe('quantidade.gte.5')
    expect(condicaoParaPostgrest({ campo: 'criado', op: 'menorIgual', valor: '2026-01-31' }, campos)).toBe('created_at.lte.2026-01-31')
    expect(condicaoParaPostgrest({ campo: 'status', op: 'igual', valor: 'ativo' }, campos)).toBe('status.eq.ativo')
  })
  it('recusa o inválido', () => {
    expect(condicaoParaPostgrest({ campo: 'x', op: 'igual', valor: '1' }, campos)).toBeNull()
    expect(condicaoParaPostgrest({ campo: 'nome', op: 'maiorIgual', valor: 'a' }, campos)).toBeNull()
    expect(condicaoParaPostgrest({ campo: 'qtd', op: 'igual', valor: 'abc' }, campos)).toBeNull()
    expect(condicaoParaPostgrest({ campo: 'criado', op: 'maiorIgual', valor: '31/01/2026' }, campos)).toBeNull()
    expect(condicaoParaPostgrest({ campo: 'status', op: 'igual', valor: 'outro' }, campos)).toBeNull()
    expect(condicaoParaPostgrest({ campo: 'nome', op: 'contem', valor: '  ' }, campos)).toBeNull()
  })
  it('tira a sintaxe do PostgREST do texto (sem injetar outro filtro)', () => {
    expect(condicaoParaPostgrest({ campo: 'nome', op: 'contem', valor: 'a),status.eq.x' }, campos)).toBe('nome.ilike.*a status eq x*')
  })
})

describe('expressoesAvancadas', () => {
  const cs = [{ campo: 'nome', op: 'contem' as const, valor: 'a' }, { campo: 'qtd', op: 'maiorIgual' as const, valor: '2' }, { campo: 'qtd', op: 'igual' as const, valor: 'x' }]
  it('E = uma expressão por condição', () => expect(expressoesAvancadas({ modo: 'e', condicoes: cs }, campos)).toEqual(['nome.ilike.*a*', 'quantidade.gte.2']))
  it('OU = uma expressão só', () => expect(expressoesAvancadas({ modo: 'ou', condicoes: cs }, campos)).toEqual(['nome.ilike.*a*,quantidade.gte.2']))
  it('vazio = nada', () => expect(expressoesAvancadas({ modo: 'e', condicoes: [] }, campos)).toEqual([]))
})

describe('endereço', () => {
  it('ida e volta', () => {
    const b = { modo: 'ou' as const, condicoes: [{ campo: 'nome', op: 'contem' as const, valor: 'x' }] }
    expect(avancadaDaUrl(avancadaParaUrl(b), campos)).toEqual(b)
  })
  it('ignora lixo e campo/operador inválidos', () => {
    expect(avancadaDaUrl('{{', campos).condicoes).toEqual([])
    expect(avancadaDaUrl(JSON.stringify(['e', ['zzz', 'igual', '1'], ['nome', 'maiorIgual', '1'], ['qtd', 'igual', '1']]), campos).condicoes).toEqual([{ campo: 'qtd', op: 'igual', valor: '1' }])
  })
})
