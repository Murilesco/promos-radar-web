import 'server-only'
/**
 * Leituras PÚBLICAS do catálogo (qualquer visitante vê preços e ofertas).
 *
 * Justificativa da chave de serviço (CLAUDE.md, princípio 6): são só leituras de dado público, sem filtro por
 * pessoa, e a tabela promocoes (600 mil+ linhas) estoura o tempo-limite curto do papel anon. Nada aqui grava
 * nem devolve dado pessoal; escrever no catálogo passa por exigirPermissao (rotas de curadoria).
 */
import { createServiceClient } from '@/lib/supabase/server'
import type { Oferta, OrdemProdutos, ProdutoComOfertas } from './tipos'
import { semPrecoImpossivel } from './historico'

export const TAMANHO_PAGINA = 24

const COLUNAS_PRODUTO = 'id, nome_canonico, categoria, marca, variante, ml_thumbnail, num_ofertas, melhor_preco, ultima_oferta'

export async function listarProdutos(args: { busca: string; ordem: OrdemProdutos; offset: number }): Promise<ProdutoComOfertas[]> {
  const supabase = createServiceClient()
  const offset = Math.max(0, Math.min(args.offset, 10_000))
  const linhas = args.busca.trim() ? await buscarComRelevancia(args.busca, args.ordem, offset) : await listarSemBusca(args.ordem, offset)

  // a view materializada pode estar atrás da tabela base na foto do produto
  const semFoto = linhas.filter((p) => !p.ml_thumbnail).map((p) => p.id)
  if (semFoto.length > 0) {
    const { data: fotos } = await supabase
      .from('catalogo_produtos').select('id, ml_thumbnail').in('id', semFoto).not('ml_thumbnail', 'is', null).neq('ml_thumbnail', '')
    const mapa = new Map((fotos ?? []).map((f) => [f.id as number, f.ml_thumbnail as string]))
    for (const p of linhas) if (!p.ml_thumbnail && mapa.has(p.id)) p.ml_thumbnail = mapa.get(p.id)!
  }
  return linhas
}

/**
 * Com texto buscado: função buscar_produtos (migration 0012) — sem acento, «airfryer» acha «Air Fryer», «ps5» não
 * casa «FPS50», e ordem por relevância. O texto vai como parâmetro da função, não como filtro do PostgREST.
 */
async function buscarComRelevancia(busca: string, ordem: OrdemProdutos, offset: number): Promise<ProdutoComOfertas[]> {
  const { data, error } = await createServiceClient().rpc('buscar_produtos', {
    p_busca: busca, p_ordem: ordem, p_offset: offset, p_limite: TAMANHO_PAGINA,
  })
  if (error) throw new Error(`busca: ${error.message}`)
  return (data ?? []) as ProdutoComOfertas[]
}

async function listarSemBusca(ordem: OrdemProdutos, offset: number): Promise<ProdutoComOfertas[]> {
  // oculto = coluna calculada da migration 0017 (cupons e frases dos canais que viraram «produto»)
  let q = createServiceClient().from('catalogo_com_ofertas').select(COLUNAS_PRODUTO).is('oculto', false)
    .range(offset, offset + TAMANHO_PAGINA - 1)

  if (ordem === 'menor_preco') {
    q = q.not('melhor_preco', 'is', null).gt('melhor_preco', 0).order('melhor_preco', { ascending: true })
  } else if (ordem === 'mais_ofertas') {
    q = q.gt('num_ofertas', 0).order('num_ofertas', { ascending: false })
  } else {
    q = q.not('ultima_oferta', 'is', null).order('ultima_oferta', { ascending: false })
  }
  // desempate fixo: sem ele a paginação repete ou pula produtos com o mesmo valor
  const { data, error } = await q.order('id', { ascending: true })
  if (error) throw new Error(`catálogo: ${error.message}`)
  return (data ?? []) as ProdutoComOfertas[]
}

export interface ProdutoDetalhe {
  id: number
  nome_canonico: string
  categoria: string | null
  subcategoria: string | null
  marca: string | null
  variante: string | null
  ml_thumbnail: string | null
}

export async function produtoPorNome(nome: string): Promise<ProdutoDetalhe | null> {
  const { data, error } = await createServiceClient()
    .from('catalogo_produtos')
    .select('id, nome_canonico, categoria, subcategoria, marca, variante, ml_thumbnail')
    .eq('nome_canonico', nome)
    .maybeSingle()
  if (error) throw new Error(`produto: ${error.message}`)
  return data as ProdutoDetalhe | null
}

/** Palavras do nome (3+ letras, sem número puro) para descartar oferta vinculada por engano. */
export function palavrasChave(nome: string): string[] {
  return nome.toLowerCase().split(/[\s\-/,.()[\]]+/).filter((w) => w.length >= 3 && !/^\d+$/.test(w)).slice(0, 8)
}

export function ofertaRelevante(texto: string | null, chaves: string[]): boolean {
  if (!texto || chaves.length === 0) return true
  const t = texto.toLowerCase()
  return chaves.some((k) => t.includes(k))
}

type LinhaOferta = Omit<Oferta, 'loja_nome'> & { lojas: { nome: string } | null }

/** Ofertas do produto (pelo vínculo id_catalogo), mais recentes primeiro; sem produto no catálogo, busca pelo texto. */
export async function ofertasDoProduto(produto: ProdutoDetalhe | null, nome: string): Promise<Oferta[]> {
  if (!produto) return historicoPorTexto(nome)
  const { data, error } = await createServiceClient()
    .from('promocoes').select('id, produto, preco, preco_de, link, data_criacao, lojas(nome)').not('preco', 'is', null)
    .eq('id_catalogo', produto.id).order('data_criacao', { ascending: false }).limit(300)
  if (error) throw new Error(`ofertas: ${error.message}`)
  const chaves = palavrasChave(produto.nome_canonico)
  return semPrecoImpossivel(((data ?? []) as unknown as LinhaOferta[])
    .filter((o) => ofertaRelevante(o.produto, chaves))
    .map(({ lojas, ...o }) => ({ ...o, loja_nome: lojas?.nome ?? null })))
}

/**
 * Ofertas cujo texto tem TODAS as palavras buscadas (função historico_por_texto, migration 0016), ligadas ou não a
 * um produto do catálogo: «q990h» acha «HW-Q990H» e não acha «Q990D». Mais recentes primeiro, até 300.
 * Post de cupom («Cupom Shopee R$ 20 off») não é preço de produto: sai, a não ser que a busca peça cupom.
 * Preço impossível (abaixo de R$ 5 ou de 1/4 do preço comum) também sai: semPrecoImpossivel.
 * O texto vai como parâmetro da função, não como filtro do PostgREST.
 */
const RE_CUPOM = /\bcupo(m|ns)\b/i

export async function historicoPorTexto(busca: string): Promise<Oferta[]> {
  if (!busca.trim()) return []
  const { data, error } = await createServiceClient().rpc('historico_por_texto', { p_busca: busca.slice(0, 120), p_limite: 300 })
  if (error) throw new Error(`histórico: ${error.message}`)
  const querCupom = RE_CUPOM.test(busca)
  return semPrecoImpossivel(((data ?? []) as Oferta[]).filter((o) => querCupom || !RE_CUPOM.test(o.produto ?? '')).map((o) => ({ ...o, preco: o.preco === null ? null : Number(o.preco), preco_de: o.preco_de === null ? null : Number(o.preco_de) })))
}
