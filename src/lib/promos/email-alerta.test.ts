import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const { gerarPdf, linhasDoResumo, montarCorpo } = await import('./email-alerta')

const ofertas = [
  { produto: 'Soundbar Samsung HW-Q990H', preco: 5599.9, data_criacao: '2026-12-01T12:00:00Z', link: 'https://exemplo.com/a', loja_nome: 'Amazon' },
  { produto: 'Soundbar Samsung HW-Q990H', preco: 5444.05, data_criacao: '2026-11-24T03:17:09Z', link: 'https://exemplo.com/b', loja_nome: null },
  { produto: 'Soundbar Samsung HW-Q990H', preco: 5533.65, data_criacao: '2026-10-10T12:00:00Z', link: null, loja_nome: 'Magalu' },
]

describe('e-mail de confirmação do alerta', () => {
  it('traz o resumo do histórico como a página do produto', () => {
    const l = linhasDoResumo(ofertas)
    expect(l[0]).toContain('Menor preço já visto')
    expect(l[0]).toContain('5.444,05')
    expect(l.join('\n')).toContain('Preço comum (mediana)')
    expect(l.at(-1)).toBe('3 ofertas no histórico.')
  })
  it('corpo lista as ofertas com data e loja e aponta para o histórico no site', () => {
    const corpo = montarCorpo('q990h', ofertas, 'https://site.exemplo/')
    expect(corpo).toContain('(Amazon)')
    expect(corpo).toContain('https://site.exemplo/produto/q990h')
    expect(corpo).not.toContain('Nenhum anúncio')
  })
  it('sem ofertas, avisa que ainda não há anúncio', () => {
    expect(montarCorpo('xyz', [], 'https://site.exemplo')).toContain('Nenhum anúncio encontrado ainda')
    expect(linhasDoResumo([])).toEqual([])
  })
  it('gera um PDF', async () => {
    const pdf = await gerarPdf('q990h', ofertas)
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF')
  })
})
