/** Pesquisa pronta nos comparadores e lojas, para a pessoa ver o preço de agora num clique (o site não raspa preço). */
export interface PesquisaExterna {
  nome: string
  url: string
}

export function pesquisasDePreco(termo: string): PesquisaExterna[] {
  const q = encodeURIComponent(termo.trim())
  const traco = encodeURIComponent(termo.trim().replace(/\s+/g, '-'))
  return [
    { nome: 'Google Shopping', url: `https://www.google.com/search?tbm=shop&q=${q}` }, // vazamento-ok: pesquisa pública
    { nome: 'Mercado Livre', url: `https://lista.mercadolivre.com.br/${traco}` }, // vazamento-ok: pesquisa pública da loja
    { nome: 'Amazon', url: `https://www.amazon.com.br/s?k=${q}` }, // vazamento-ok: pesquisa pública da loja
    { nome: 'Buscapé', url: `https://www.buscape.com.br/search?q=${q}` }, // vazamento-ok: pesquisa pública
  ]
}
