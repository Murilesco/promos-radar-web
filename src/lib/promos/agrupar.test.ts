import { describe, expect, it } from 'vitest'
import { agruparAnuncios, type LinhaAnuncio } from './agrupar'

const a = (id: number, id_catalogo: number | null, data: string, loja_id: number | null = 1): LinhaAnuncio => ({
  id, id_catalogo, data_criacao: data, loja_id, produto: `anúncio ${id}`, preco: 10, link: null,
})
const produtos = new Map([
  [7, { id: 7, nome_canonico: 'Air Fryer X', categoria: null, marca: null }],
  [8, { id: 8, nome_canonico: 'Air Fryer Y', categoria: null, marca: null }],
])
const lojas = new Map([[1, 'Amazon']])

describe('agruparAnuncios', () => {
  it('separa por produto e põe o mais recente primeiro', () => {
    const g = agruparAnuncios([a(1, 7, '2026-12-01'), a(2, 8, '2026-12-10'), a(3, 7, '2026-12-02')], produtos, lojas)
    expect(g.map((x) => x.produto?.id ?? null)).toEqual([8, 7, null])
    expect(g[1]?.anuncios.map((x) => x.id)).toEqual([1, 3])
  })
  it('sem vínculo ou com produto que não existe mais vai para «sem produto», sempre o último', () => {
    const g = agruparAnuncios([a(1, null, '2026-12-01'), a(2, 99, '2026-12-11')], produtos, lojas)
    expect(g).toHaveLength(1)
    expect(g[0]?.produto).toBeNull()
    expect(g[0]?.anuncios.map((x) => x.id)).toEqual([1, 2])
  })
  it('resolve o nome da loja', () => {
    const g = agruparAnuncios([a(1, 7, '2026-12-01', 1), a(2, 7, '2026-12-01', 5)], produtos, lojas)
    expect(g[0]?.anuncios.map((x) => x.loja_nome)).toEqual(['Amazon', null])
  })
})
