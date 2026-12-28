import 'server-only'
/**
 * Ficha do produto pelo catálogo do Mercado Livre (fotos, nome oficial, marca, modelo, ficha técnica, descrição e o
 * preço da compra principal), guardada em referencias_ml (migration 0020). O Mercado Livre limita pedidos (429) e a
 * cota é a mesma do robô de fotos: a página lê da tabela e só consulta a API quando não há ficha ou ela venceu.
 *
 * Justificativa da chave de serviço (CLAUDE.md, princípio 6): a tabela não tem dado pessoal e só o servidor grava.
 */
import { createServiceClient } from '@/lib/supabase/server'
import { log } from '@/lib/log'
import { ehComboOuAcessorio } from './historico'

export interface ItemFicha {
  nome: string
  valor: string
}

export interface ReferenciaMl {
  nome: string
  marca: string | null
  modelo: string | null
  fotos: string[]
  ficha: ItemFicha[]
  descricao: string | null
  link_ml: string | null
  preco_ml: number | null
  buscado_em: string
}

const API = 'https://api.mercadolibre.com'
const VALIDADE_ACHOU_MS = 30 * 86_400_000
const VALIDADE_NAO_ACHOU_MS = 7 * 86_400_000
const TEMPO_LIMITE_MS = 4000
/** Dados internos ou repetidos do cabeçalho: não entram na ficha técnica. */
const FORA_DA_FICHA = new Set(['BRAND', 'MODEL', 'GTIN', 'MPN', 'SELLER_SKU', 'PACKAGE_DATA_SOURCE', 'ITEM_CONDITION', 'IS_KIT'])

/** Minúsculo, sem acento e só letras/números separados por espaço (como normalizar_busca do banco). */
export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

/** O produto do Mercado Livre serve se tiver todas as palavras da busca no nome ou no modelo («q990h» → «HW-Q990H»). */
export function produtoCombina(busca: string, nomeProduto: string, modelo: string | null = null): boolean {
  const alvo = ` ${normalizar(`${nomeProduto} ${modelo ?? ''}`)} `
  const alvoColado = alvo.replace(/ /g, '')
  const palavras = normalizar(busca).split(' ').filter((p) => p.length >= 2)
  return palavras.length > 0 && palavras.every((p) => alvo.includes(p) || alvoColado.includes(p))
}

let tokenCache: { valor: string; ate: number } | null = null

async function token(): Promise<string | null> {
  if (tokenCache && tokenCache.ate > Date.now()) return tokenCache.valor
  const id = process.env.ML_CLIENT_ID
  const segredo = process.env.ML_CLIENT_SECRET
  if (!id || !segredo) return null
  const r = await fetch(`${API}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id, client_secret: segredo }),
    signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
  })
  if (!r.ok) throw new Error(`token do Mercado Livre: HTTP ${r.status}`)
  const j = (await r.json()) as { access_token: string; expires_in?: number }
  tokenCache = { valor: j.access_token, ate: Date.now() + Math.max(60, (j.expires_in ?? 21600) - 300) * 1000 }
  return j.access_token
}

class LimiteMl extends Error {}

const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

async function getMl<T>(caminho: string, chave: string): Promise<T> {
  const pedir = () => fetch(`${API}${caminho}`, { headers: { Authorization: `Bearer ${chave}` }, signal: AbortSignal.timeout(TEMPO_LIMITE_MS) })
  let r = await pedir()
  // o limite do Mercado Livre é por rajada: uma espera curta costuma bastar (só uma vez, para a página não travar)
  if (r.status === 429) {
    await esperar(2500)
    r = await pedir()
  }
  if (r.status === 429) throw new LimiteMl('Mercado Livre limitou os pedidos (429)')
  if (!r.ok) throw new Error(`Mercado Livre ${caminho.split('?')[0]}: HTTP ${r.status}`)
  return (await r.json()) as T
}

interface ProdutoMl {
  id: string
  name: string
  permalink?: string
  pictures?: { url?: string; secure_url?: string }[]
  attributes?: { id: string; name: string; value_name: string | null }[]
  short_description?: { content?: string } | null
  buy_box_winner?: { price?: number } | null
}

/** Busca no catálogo do Mercado Livre o produto que combina com a busca e monta a ficha. null se nenhum combina. */
async function buscarNoMl(busca: string): Promise<Omit<ReferenciaMl, 'buscado_em'> & { ml_produto_id: string } | null> {
  const chave = await token()
  if (!chave) return null
  const q = new URLSearchParams({ site_id: 'MLB', q: busca.slice(0, 120), status: 'active', limit: '10' })
  const lista = await getMl<{ results?: { id: string; name: string }[] }>(`/products/search?${q}`, chave)
  // «TV 100" + Soundbar Q990H» também tem «q990h»: combo e acessório não servem de ficha do produto
  const candidato = (lista.results ?? []).find((p) => produtoCombina(busca, p.name) && !ehComboOuAcessorio(p.name, busca))
  if (!candidato) return null
  const p = await getMl<ProdutoMl>(`/products/${encodeURIComponent(candidato.id)}`, chave)
  const atributo = (id: string) => p.attributes?.find((a) => a.id === id)?.value_name ?? null
  const fotos = (p.pictures ?? []).map((f) => f.secure_url ?? f.url ?? '').filter((u) => u.startsWith('https://')).slice(0, 6)
  const ficha = (p.attributes ?? [])
    .filter((a) => a.value_name && !FORA_DA_FICHA.has(a.id))
    .slice(0, 18)
    .map((a) => ({ nome: a.name, valor: a.value_name as string }))
  const descricao = p.short_description?.content?.replace(/\s+\n/g, '\n').trim().slice(0, 1200) || null
  return {
    ml_produto_id: p.id,
    nome: p.name,
    marca: atributo('BRAND'),
    modelo: atributo('MODEL'),
    fotos,
    ficha,
    descricao,
    // o catálogo costuma vir sem permalink: a página do produto no Mercado Livre é /p/<código>
    link_ml: p.permalink?.startsWith('https://') ? p.permalink : `https://www.mercadolivre.com.br/p/${encodeURIComponent(p.id)}`, // vazamento-ok: página pública do catálogo
    preco_ml: typeof p.buy_box_winner?.price === 'number' ? p.buy_box_winner.price : null,
  }
}

/**
 * Ficha do produto para a página: da tabela se estiver em dia; senão consulta o Mercado Livre e guarda.
 * Nunca derruba a página: sem credencial, com limite (429) ou erro, devolve a ficha antiga (se houver) ou null.
 */
export async function referenciaDoProduto(busca: string): Promise<ReferenciaMl | null> {
  const chave = normalizar(busca)
  if (!chave) return null
  const sb = createServiceClient()
  const { data: guardada } = await sb.from('referencias_ml').select('*').eq('chave', chave).maybeSingle()
  const antiga = guardada && guardada.achou ? (guardada as unknown as ReferenciaMl) : null
  if (guardada) {
    const idade = Date.now() - new Date(guardada.buscado_em as string).getTime()
    if (idade < (guardada.achou ? VALIDADE_ACHOU_MS : VALIDADE_NAO_ACHOU_MS)) return antiga
  }
  try {
    const achada = await buscarNoMl(busca)
    if (!achada && !process.env.ML_CLIENT_ID) return antiga
    const linha = achada
      ? { chave, achou: true, ...achada, buscado_em: new Date().toISOString() }
      : { chave, achou: false, buscado_em: new Date().toISOString() }
    const { error } = await sb.from('referencias_ml').upsert(linha)
    if (error) log.warn('referencia-ml', 'não foi possível guardar a ficha', { erro: error.message })
    return achada ? { ...achada, buscado_em: linha.buscado_em } : null
  } catch (e) {
    // 429 ou queda do Mercado Livre: tenta de novo na próxima visita, sem gravar «não achou»
    log.warn('referencia-ml', 'Mercado Livre não respondeu', { motivo: e instanceof LimiteMl ? '429' : String(e) })
    return antiga
  }
}
