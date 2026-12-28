import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createServiceClient: () => ({}) }))
const { normalizar, produtoCombina } = await import('./referencia-ml')
const { pesquisasDePreco } = await import('./pesquisa-externa')

describe('ficha do Mercado Livre', () => {
  it('normaliza como a busca do banco', () => {
    expect(normalizar('  Soundbar SAMSUNG HW-Q990H, Ação ')).toBe('soundbar samsung hw q990h acao')
  })
  it('aceita o produto só se tiver todas as palavras da busca (no nome ou no modelo)', () => {
    expect(produtoCombina('q990h', 'Soundbar Samsung HW-Q990H 11.1.4')).toBe(true)
    expect(produtoCombina('q990h', 'Soundbar Samsung HW-Q990D')).toBe(false)
    expect(produtoCombina('samsung q990h', 'Soundbar Samsung', 'HW-Q990H')).toBe(true)
    expect(produtoCombina('rtx 5070', 'Placa de vídeo RTX 5070 Ti')).toBe(true)
    expect(produtoCombina('rtx 5070', 'Placa de vídeo RTX 4070')).toBe(false)
    expect(produtoCombina('', 'qualquer')).toBe(false)
  })
})

describe('preço agora', () => {
  it('monta a pesquisa pronta com o termo codificado', () => {
    const p = pesquisasDePreco('Soundbar Q990H & cia')
    expect(p.map((x) => x.nome)).toEqual(['Google Shopping', 'Mercado Livre', 'Amazon', 'Buscapé'])
    expect(p[0]!.url).toContain('q=Soundbar%20Q990H%20%26%20cia')
    expect(p[1]!.url.endsWith('/Soundbar-Q990H-%26-cia')).toBe(true)
  })
})
