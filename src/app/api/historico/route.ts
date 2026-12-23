import { NextResponse, type NextRequest } from 'next/server'
import { historicoPorTexto } from '@/lib/promos/consultas'
import { ehComboOuAcessorio, resumirHistorico } from '@/lib/promos/historico'
import { log } from '@/lib/log'

/**
 * GET /api/historico?busca= — resumo do histórico de preço pelo texto das ofertas (público), para a busca da página
 * inicial mostrar «menor preço já visto» mesmo quando o produto não está no catálogo. Combos e acessórios ficam fora.
 */
export async function GET(req: NextRequest) {
  const busca = (req.nextUrl.searchParams.get('busca') ?? '').trim().slice(0, 120)
  if (!busca) return NextResponse.json({ total: 0, resumo: null })
  try {
    const ofertas = (await historicoPorTexto(busca)).filter((o) => !ehComboOuAcessorio(o.produto, busca))
    return NextResponse.json({ total: ofertas.length, resumo: resumirHistorico(ofertas) }, {
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' },
    })
  } catch (e) {
    log.error('historico', 'falha no histórico por texto', { erro: e })
    return NextResponse.json({ erro: 'Não foi possível carregar o histórico.' }, { status: 500 })
  }
}
