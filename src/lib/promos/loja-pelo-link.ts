import 'server-only'
import { LOJA_DOMINIO } from './lojas'

/** Domínios que não estão no mapa de ícones mas são da mesma loja (programas de afiliado). */
const OUTROS_DOMINIOS: Record<string, string> = {
  'magazinevoce.com.br': 'Magalu', // vazamento-ok: domínio público da loja (afiliado)
  'mercadolivre.com': 'Mercado Livre', // vazamento-ok: domínio público da loja
  'amazon.com': 'Amazon', // vazamento-ok: domínio público da loja
  'netshoes.com.br': 'Netshoes', // vazamento-ok: domínio público da loja
}

/** Parâmetros em que redes de afiliado (linksynergy, awin…) levam o endereço final da loja. */
const PARAMETROS_DE_DESTINO = ['murl', 'url', 'u', 'ued', 'destination']

/**
 * Encurtadores que os canais usam. Só estes são seguidos (um pedido por salto, sem baixar a página): o link vem de
 * mensagem de terceiros, e seguir qualquer endereço faria o servidor visitar o que o canal quisesse.
 */
const ENCURTADORES = new Set([
  'cutt.ly', 'bit.ly', 'amzn.to', 'tinyurl.com', 'shope.ee', 's.shopee.com.br', 'tidd.ly', 'divulgador.magalu.com', // vazamento-ok: encurtadores públicos
])

const DOMINIO_PARA_LOJA: [string, string][] = [
  ...Object.entries(LOJA_DOMINIO).map(([loja, dominio]) => [dominio, loja] as [string, string]),
  ...Object.entries(OUTROS_DOMINIOS),
].filter(([, loja]) => loja !== 'amazon')

/** Nome da loja pelo endereço do site (site da Magazine Luiza → «Magalu»); null se não for loja conhecida. */
export function lojaDoEndereco(endereco: string): string | null {
  let host: string
  try {
    host = new URL(endereco).hostname.toLowerCase()
  } catch {
    return null
  }
  const achou = DOMINIO_PARA_LOJA.find(([dominio]) => host === dominio || host.endsWith(`.${dominio}`))
  if (achou) return achou[1]
  // rede de afiliado: o endereço da loja vem dentro do link (…/deeplink?murl=<endereço da loja>)
  const params = new URL(endereco).searchParams
  for (const nome of PARAMETROS_DE_DESTINO) {
    const destino = params.get(nome)
    if (destino && /^https?:\/\//i.test(destino)) return lojaDoEndereco(destino)
  }
  return null
}

/** Loja do link da oferta, seguindo até 3 saltos de encurtador conhecido (3 s cada). null se não descobrir. */
export async function lojaPeloLink(link: string | null): Promise<string | null> {
  let atual = link
  for (let salto = 0; atual && salto <= 3; salto++) {
    const loja = lojaDoEndereco(atual)
    if (loja) return loja
    let url: URL
    try {
      url = new URL(atual)
    } catch {
      return null
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    if (!ENCURTADORES.has(url.hostname.toLowerCase())) return null
    try {
      const r = await fetch(url, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(3000) })
      const destino = r.headers.get('location')
      atual = destino ? new URL(destino, url).toString() : null
    } catch {
      return null
    }
  }
  return null
}

const cacheLoja = new Map<string, string | null>()

/**
 * Preenche loja_nome das ofertas que vieram sem loja, pelo link. Segue no máximo `limite` links por chamada (as
 * primeiras da lista) e lembra o resultado por processo, para a página não refazer os mesmos pedidos.
 */
export async function preencherLojas<T extends { link: string | null; loja_nome: string | null }>(ofertas: T[], limite = 40): Promise<T[]> {
  let seguidos = 0
  return Promise.all(ofertas.map(async (o) => {
    if (o.loja_nome || !o.link) return o
    const direto = lojaDoEndereco(o.link)
    if (direto) return { ...o, loja_nome: direto }
    if (cacheLoja.has(o.link)) return { ...o, loja_nome: cacheLoja.get(o.link) ?? null }
    if (seguidos++ >= limite) return o
    const loja = await lojaPeloLink(o.link)
    cacheLoja.set(o.link, loja)
    return { ...o, loja_nome: loja }
  }))
}
