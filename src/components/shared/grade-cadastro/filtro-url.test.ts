import { describe, expect, it } from 'vitest'
import { estadoDaUrl, estadoInicial, estadoParaUrl } from './filtro-url'
import { coluna } from './coluna'
import type { GradeConfig } from './tipos'

type Linha = { id: string; nome: string }
const cfg: GradeConfig<Linha> = {
  entidade: 'teste', titulo: 'Testes', singular: 'teste', fonteLeitura: 'testes', select: 'id,nome,status',
  idDe: (l) => l.id, nomeDe: (l) => l.nome, buscaCampos: ['nome'],
  ordemPadrao: { col: 'nome', dir: 'asc' },
  colunas: [coluna('nome', 'Nome', 200, (l) => l.nome, { ordenarPor: 'nome' }), coluna('obs', 'Obs', 100, () => '')],
  filtros: [
    { id: 'status', label: 'Status', campo: 'status', tipo: 'opcoes', opcoes: [{ value: 'ativo', label: 'Ativo' }, { value: 'inativo', label: 'Inativo' }], valorInicial: 'ativo' },
    { id: 'nome', label: 'Nome', campo: 'nome', tipo: 'texto' },
  ],
}

describe('filtro-url', () => {
  it('sem endereço: estado inicial (com o valor inicial do filtro)', () => {
    const e = estadoDaUrl('', cfg)
    expect(e).toEqual(estadoInicial(cfg))
    expect(e.filtros).toEqual({ status: 'ativo' })
  })
  it('lê busca, página, tamanho, ordem e filtros', () => {
    const e = estadoDaUrl('?q=ma&p=3&t=50&o=nome&d=desc&f_status=inativo&f_nome=jo', cfg)
    expect(e).toMatchObject({ busca: 'ma', pagina: 3, tamanho: 50, ordem: { col: 'nome', dir: 'desc' }, filtros: { status: 'inativo', nome: 'jo' } })
  })
  it('ignora lixo do endereço: página/tamanho inválidos, coluna não ordenável, opção fora da lista', () => {
    const e = estadoDaUrl('?p=-4&t=9999&o=obs&d=desc&f_status=hack&q=a,b(c)', cfg)
    expect(e.pagina).toBe(1)
    expect(e.tamanho).toBe(20)
    expect(e.ordem).toEqual(cfg.ordemPadrao)
    expect(e.filtros).toEqual({})
    expect(e.busca).toBe('a b c')
  })
  it('filtro limpo de propósito (f_status=) vence o valor inicial', () => {
    expect(estadoDaUrl('?f_status=', cfg).filtros).toEqual({})
  })
  it('ida e volta: o que sai para o endereço volta igual', () => {
    for (const e of [
      estadoInicial(cfg),
      { ...estadoInicial(cfg), busca: 'maria', pagina: 2, tamanho: 100, ordem: { col: 'nome', dir: 'desc' as const }, filtros: { status: 'inativo', nome: 'jo' } },
      { ...estadoInicial(cfg), filtros: {} },
    ]) {
      expect(estadoDaUrl(estadoParaUrl(e, cfg), cfg)).toEqual(e)
    }
  })
  it('estado inicial gera endereço vazio', () => {
    expect(estadoParaUrl(estadoInicial(cfg), cfg)).toBe('')
  })
})

describe('busca avançada no endereço', () => {
  it('ida e volta e descarta o inválido', async () => {
    const { estadoDaUrl, estadoParaUrl } = await import('./filtro-url')
    const c = { ...cfg, camposAvancados: [{ id: 'nome', label: 'Nome', campo: 'nome', tipo: 'texto' as const }] }
    const e = estadoDaUrl(estadoParaUrl({ ...estadoDaUrl('', c), avancada: { modo: 'ou', condicoes: [{ campo: 'nome', op: 'contem', valor: 'x' }] } }, c), c)
    expect(e.avancada).toEqual({ modo: 'ou', condicoes: [{ campo: 'nome', op: 'contem', valor: 'x' }] })
    expect(estadoDaUrl('av=%5B%22e%22%2C%5B%22zz%22%2C%22igual%22%2C%221%22%5D%5D', c).avancada?.condicoes).toEqual([])
  })
})
