import { NextResponse, type NextRequest } from 'next/server'
import { listarProdutos } from '@/lib/promos/consultas'
import type { OrdemProdutos } from '@/lib/promos/tipos'
import { log } from '@/lib/log'

const ORDENS: OrdemProdutos[] = ['relevancia', 'recente', 'menor_preco', 'mais_ofertas']

/** GET /api/produtos?busca=&ordem=&offset= — catálogo público, paginado no servidor. */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams
  const ordemPedida = p.get('ordem') as OrdemProdutos | null
  const busca = (p.get('busca') ?? '').slice(0, 120)
  const padrao: OrdemProdutos = busca.trim() ? 'relevancia' : 'recente'
  const ordem = ordemPedida && ORDENS.includes(ordemPedida) ? ordemPedida : padrao
  const offset = Number.parseInt(p.get('offset') ?? '0', 10) || 0
  try {
    const produtos = await listarProdutos({ busca, ordem, offset })
    return NextResponse.json(produtos, {
      // 5 min no CDN; até 10 min servindo o antigo enquanto revalida
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' },
    })
  } catch (e) {
    log.error('catalogo', 'falha ao listar produtos', { erro: e })
    return NextResponse.json({ erro: 'Não foi possível carregar os produtos.' }, { status: 500 })
  }
}
