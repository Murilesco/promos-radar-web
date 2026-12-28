import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const { linhasDoResumo, montarCorpo, montarHtml } = await import('./email-alerta')
const { gerarPdfHistorico, nomeDoProduto } = await import('./pdf-historico')
const { lojaDoEndereco } = await import('./loja-pelo-link')

const ofertas = [
  { produto: '(Lançamento 2026) Soundbar Samsung Q990H | De', preco: 5599.9, preco_de: 8186, data_criacao: '2026-12-01T12:00:00Z', link: 'https://exemplo.com/a', loja_nome: 'Amazon' },
  { produto: '(Lançamento 2026) Soundbar Samsung Q990H | De', preco: 5444.05, preco_de: null, data_criacao: '2026-11-24T03:17:09Z', link: 'https://exemplo.com/b', loja_nome: null },
  { produto: 'Soundbar Samsung Q990H 11.1.4', preco: 5533.65, preco_de: null, data_criacao: '2026-10-10T12:00:00Z', link: null, loja_nome: 'Magalu' },
]

describe('e-mail de confirmação do alerta', () => {
  it('traz o resumo do histórico como a página do produto', () => {
    const l = linhasDoResumo(ofertas)
    expect(l[0]).toContain('Menor preço já visto')
    expect(l[0]).toContain('5.444,05')
    expect(l.at(-1)).toBe('3 ofertas no histórico.')
  })
  it('texto e HTML apontam para o histórico no site e escapam o termo', () => {
    expect(montarCorpo('q990h', ofertas, 'https://site.exemplo/')).toContain('https://site.exemplo/produto/q990h')
    const html = montarHtml('<b>q990h</b>', ofertas, 'https://site.exemplo')
    expect(html).toContain('Abrir oferta')
    expect(html).toContain('&lt;b&gt;q990h&lt;/b&gt;')
    expect(html).not.toContain('<b>q990h</b>')
  })
  it('sem ofertas, avisa que ainda não há anúncio', () => {
    expect(montarCorpo('xyz', [], 'https://site.exemplo')).toContain('Nenhum anúncio encontrado ainda')
    expect(montarHtml('xyz', [], 'https://site.exemplo')).toContain('Nenhuma oferta encontrada ainda')
  })
})

describe('PDF do histórico', () => {
  it('título é o nome mais frequente dos anúncios, sem «(Lançamento…)» nem «| De»', () => {
    expect(nomeDoProduto('q990h', ofertas)).toBe('Soundbar Samsung Q990H')
    expect(nomeDoProduto('q990h', [])).toBe('q990h')
  })
  it('gera PDF com e sem ofertas', async () => {
    expect((await gerarPdfHistorico('q990h', ofertas, 'https://site.exemplo/produto/q990h')).subarray(0, 4).toString()).toBe('%PDF')
    expect((await gerarPdfHistorico('xyz', [], 'https://site.exemplo')).subarray(0, 4).toString()).toBe('%PDF')
  })
})

describe('loja pelo endereço', () => {
  it('reconhece o site da loja, inclusive subdomínio e afiliado', () => {
    expect(lojaDoEndereco('https://www.magazineluiza.com.br/x/p/1')).toBe('Magalu') // vazamento-ok: domínio público de loja (teste)
    expect(lojaDoEndereco('https://www.magazinevoce.com.br/loja/x')).toBe('Magalu') // vazamento-ok: domínio público de loja (teste)
    expect(lojaDoEndereco('https://produto.mercadolivre.com.br/MLB-1')).toBe('Mercado Livre') // vazamento-ok: domínio público de loja (teste)
    expect(lojaDoEndereco('https://cutt.ly/abc')).toBeNull()
    expect(lojaDoEndereco('https://falsomagazineluiza.com.br')).toBeNull() // vazamento-ok: domínio público de loja (teste)
    expect(lojaDoEndereco('não é endereço')).toBeNull()
    expect(lojaDoEndereco('https://click.linksynergy.com/deeplink?id=1&murl=https%3A%2F%2Fwww.netshoes.com.br%2Fp%2Fx')).toBe('Netshoes') // vazamento-ok: domínio público de loja (teste)
    expect(lojaDoEndereco('https://click.linksynergy.com/deeplink?murl=https%3A%2F%2Fgolpe.exemplo')).toBeNull()
  })
})
