import { describe, expect, it } from 'vitest'
import {
  aplicarConsulta, chaveParametros, dataIsoValida, diasAtras, filtroBuscaOr, intervaloPagina, limparTermoBusca, montarCsv,
  ordensComDesempate, textoRegistros, totalPaginas, type ConsultaLike,
} from './consulta'
import type { GradeFiltro } from './tipos'

/** Construtor de consulta de mentira: só anota as chamadas. */
function falso() {
  const chamadas: unknown[][] = []
  const q: ConsultaLike = {
    or(e) { chamadas.push(['or', e]); return this },
    is(c, v) { chamadas.push(['is', c, v]); return this },
    eq(c, v) { chamadas.push(['eq', c, v]); return this },
    gte(c, v) { chamadas.push(['gte', c, v]); return this },
    ilike(c, v) { chamadas.push(['ilike', c, v]); return this },
    order(c, o) { chamadas.push(['order', c, o.ascending]); return this },
  }
  return { q, chamadas }
}

const filtros: GradeFiltro[] = [
  { id: 'status', label: 'Status', campo: 'status', tipo: 'opcoes', opcoes: [{ value: 'ativo', label: 'Ativo' }, { value: 'inativo', label: 'Inativo' }] },
  { id: 'nome', label: 'Nome', campo: 'nome', tipo: 'texto' },
  { id: 'desde', label: 'Desde', campo: 'created_at', tipo: 'aPartirDe' },
]

describe('grade-cadastro / consulta', () => {
  it('ordem composta vem antes do desempate por id', () => {
    expect(ordensComDesempate({ col: 'a', dir: 'asc', entao: [{ col: 'b', dir: 'desc' }] })).toEqual([
      { col: 'a', asc: true }, { col: 'b', asc: false }, { col: 'id', asc: true },
    ])
    expect(ordensComDesempate({ col: 'id', dir: 'asc' })).toEqual([{ col: 'id', asc: true }])
    expect(ordensComDesempate({ col: 'nome', dir: 'desc' }, ['k1', 'k2'])).toEqual([
      { col: 'nome', asc: false }, { col: 'k1', asc: true }, { col: 'k2', asc: true },
    ])
  })

  it('limpa o que quebra o .or() do PostgREST e os curingas do LIKE', () => {
    expect(limparTermoBusca(' Fazenda, (Boa) Vista. 100% *x* "a"\\b:c_d ')).toBe('Fazenda Boa Vista 100 x a b c d')
  })

  it('busca: null abaixo do mínimo, senão uma condição por coluna', () => {
    expect(filtroBuscaOr(['nome'], 'a')).toBeNull()
    expect(filtroBuscaOr(['nome'], ' ,, ')).toBeNull()
    expect(filtroBuscaOr([], 'abc')).toBeNull()
    expect(filtroBuscaOr(['nome', 'email'], 'ab,c')).toBe('nome.ilike.*ab c*,email.ilike.*ab c*')
  })

  it('intervalo da página (inclusivo, começa em 1) e total de páginas', () => {
    expect(intervaloPagina(1, 20)).toEqual({ de: 0, ate: 19 })
    expect(intervaloPagina(3, 50)).toEqual({ de: 100, ate: 149 })
    expect(intervaloPagina(0, 20)).toEqual({ de: 0, ate: 19 })
    expect(totalPaginas(253, 20)).toBe(13)
    expect(totalPaginas(0, 20)).toBe(1)
  })

  it('rodapé', () => {
    expect(textoRegistros(1, 20, 253, 20)).toBe('1 a 20 de 253 registros')
    expect(textoRegistros(13, 20, 253, 13)).toBe('241 a 253 de 253 registros')
    expect(textoRegistros(1, 20, 1, 1)).toBe('1 a 1 de 1 registro')
    expect(textoRegistros(1, 20, 0, 0)).toBe('Nenhum registro')
    expect(textoRegistros(1, 100, 4500, 100, true)).toBe('1 a 100 de ≈ 4500 registros')
  })

  it('datas', () => {
    expect(diasAtras(90, new Date(2026, 10, 9))).toBe('2026-08-11')
    expect(dataIsoValida('2026-08-11')).toBe(true)
    expect(dataIsoValida('11/08/2026')).toBe(false)
  })

  it('CSV: separador ;, aspas e proteção contra fórmula', () => {
    expect(montarCsv(['a', 'b'], [['x;y', '=1+1'], ['-5', 'ok']])).toBe('a;b\r\n"x;y";\'=1+1\r\n-5;ok')
  })

  it('chave dos parâmetros muda com qualquer parâmetro e ignora a sujeira da busca', () => {
    const base = { pagina: 1, tamanho: 20, busca: 'ab', ordem: { col: 'nome', dir: 'asc' as const }, filtros: {} }
    expect(chaveParametros(base)).toBe(chaveParametros({ ...base, busca: ' ab ,' }))
    expect(chaveParametros(base)).not.toBe(chaveParametros({ ...base, pagina: 2 }))
    expect(chaveParametros(base)).not.toBe(chaveParametros({ ...base, filtros: { status: 'ativo' } }))
  })
})

describe('aplicarConsulta', () => {
  const cfg = { buscaCampos: ['nome'], filtros, somenteVazios: ['deleted_at'] }
  it('aplica somente-vazios, busca, filtros e ordem com desempate, nessa ordem', () => {
    const { q, chamadas } = falso()
    aplicarConsulta(q, cfg, { busca: 'maria', ordem: { col: 'nome', dir: 'asc' }, filtros: { status: 'ativo', nome: 'jo', desde: '2026-01-31' } })
    expect(chamadas).toEqual([
      ['is', 'deleted_at', null],
      ['or', 'nome.ilike.*maria*'],
      ['eq', 'status', 'ativo'],
      ['ilike', 'nome', '%jo%'],
      ['gte', 'created_at', '2026-01-31'],
      ['order', 'nome', true],
      ['order', 'id', true],
    ])
  })
  it('ignora filtro vazio, opção fora da lista (entrada do endereço), texto curto e data inválida', () => {
    const { q, chamadas } = falso()
    aplicarConsulta(q, { ...cfg, somenteVazios: [] }, { busca: '', ordem: { col: 'id', dir: 'asc' }, filtros: { status: "x'; drop", nome: 'j', desde: 'ontem' } })
    expect(chamadas).toEqual([['order', 'id', true]])
  })
})
