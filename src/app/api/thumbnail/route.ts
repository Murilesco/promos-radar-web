import { NextResponse, type NextRequest } from 'next/server'
import { log } from '@/lib/log'

/** GET /api/thumbnail?q=nome — foto de reserva (1º resultado do Mercado Livre) para produto sem foto. */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q')?.trim().slice(0, 120)
  if (!q) return NextResponse.json({ url: null }, { status: 400 })
  try {
    const res = await fetch(`https://api.mercadolibre.com/sites/MLB/search?q=${encodeURIComponent(q)}&limit=1`, {
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return NextResponse.json({ url: null })
    const dados = (await res.json()) as { results?: { thumbnail?: string }[] }
    const foto = dados.results?.[0]?.thumbnail ?? null
    const segura = foto && foto.startsWith('https://') ? foto : null
    return NextResponse.json({ url: segura }, { headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' } })
  } catch (e) {
    log.warn('thumbnail', 'Mercado Livre não respondeu', { erro: e })
    return NextResponse.json({ url: null })
  }
}
