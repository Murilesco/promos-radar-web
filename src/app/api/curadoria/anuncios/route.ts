import { NextResponse, type NextRequest } from 'next/server'
import { exigirPermissao } from '@/lib/auth/exigir-permissao'
import { createServiceClient } from '@/lib/supabase/server'
import { buscarAnunciosPorTermo } from '@/lib/promos/busca'
import { agruparAnuncios, type LinhaAnuncio } from '@/lib/promos/agrupar'
import type { ProdutoResumo } from '@/lib/promos/tipos'
import { log } from '@/lib/log'

export const dynamic = 'force-dynamic'

/**
 * GET /api/curadoria/anuncios?q=termo — anúncios do termo agrupados por produto do catálogo.
 * Chave de serviço (justificativa): promocoes tem 600 mil+ linhas e estoura o tempo-limite dos papéis comuns;
 * a permissão «curadoria/ver» é conferida no banco antes de qualquer leitura.
 */
export async function GET(req: NextRequest) {
  const p = await exigirPermissao('curadoria', 'ver')
  if (!p.ok) return p.resposta
  const termo = (req.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 120)
  if (!termo) return NextResponse.json({ grupos: [] })

  const sb = createServiceClient()
  const [anuncios, lojas] = await Promise.all([
    buscarAnunciosPorTermo<LinhaAnuncio>(sb, termo, { colunas: 'id, produto, preco, data_criacao, loja_id, link, id_catalogo', limite: 500 }),
    sb.from('lojas').select('id, nome'),
  ])
  if (anuncios.error) {
    log.error('curadoria', 'falha ao buscar anúncios', { erro: anuncios.error.message })
    return NextResponse.json({ erro: 'Não foi possível buscar os anúncios.' }, { status: 500 })
  }
  const linhas = anuncios.data ?? []
  const ids = [...new Set(linhas.map((a) => a.id_catalogo).filter((id): id is number => id !== null))]
  const produtos = new Map<number, ProdutoResumo>()
  if (ids.length > 0) {
    const { data } = await sb.from('catalogo_produtos').select('id, nome_canonico, categoria, marca').in('id', ids)
    for (const prod of (data ?? []) as ProdutoResumo[]) produtos.set(prod.id, prod)
  }
  const mapaLojas = new Map(((lojas.data ?? []) as { id: number; nome: string }[]).map((l) => [l.id, l.nome]))
  return NextResponse.json({ grupos: agruparAnuncios(linhas, produtos, mapaLojas) })
}
