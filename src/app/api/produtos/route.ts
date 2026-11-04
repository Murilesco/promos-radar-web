import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

// Service role bypassa o statement_timeout curto da role anon
function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  )
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const ordem = searchParams.get('ordem') ?? 'recente'
  const busca = searchParams.get('busca') ?? ''
  const offset = parseInt(searchParams.get('offset') ?? '0', 10)
  const limit = 24

  const supabase = adminClient()

  let q = supabase
    .from('catalogo_com_ofertas')
    .select('id, nome_canonico, categoria, marca, variante, ml_thumbnail, num_ofertas, melhor_preco, ultima_oferta')
    .range(offset, offset + limit - 1)

  if (busca.trim()) {
    // Divide em palavras e faz AND: cada palavra deve aparecer em nome_canonico OU marca
    const palavras = busca.trim().split(/\s+/).filter(p => p.length > 1)
    for (const palavra of palavras) {
      q = q.or(`nome_canonico.ilike.%${palavra}%,marca.ilike.%${palavra}%`)
    }
  }

  if (ordem === 'recente') {
    q = q.not('ultima_oferta', 'is', null)
      .order('ultima_oferta', { ascending: false })
      .order('id', { ascending: true })
  } else if (ordem === 'menor_preco') {
    q = q.not('melhor_preco', 'is', null).gt('melhor_preco', 0)
      .order('melhor_preco', { ascending: true })
      .order('id', { ascending: true })
  } else {
    q = q.not('num_ofertas', 'eq', 0)
      .order('num_ofertas', { ascending: false })
      .order('id', { ascending: true })
  }

  const { data, error } = await q

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const rows = data ?? []

  // A view materializada pode ter ml_thumbnail desatualizado; busca direto da tabela base
  const semThumb = rows.filter(p => !p.ml_thumbnail).map(p => p.id)
  if (semThumb.length > 0) {
    const { data: thumbs } = await supabase
      .from('catalogo_produtos')
      .select('id, ml_thumbnail')
      .in('id', semThumb)
      .not('ml_thumbnail', 'is', null)
      .neq('ml_thumbnail', '')
    if (thumbs) {
      const thumbMap: Record<number, string> = {}
      thumbs.forEach(t => { if (t.ml_thumbnail) thumbMap[t.id] = t.ml_thumbnail })
      rows.forEach(p => { if (!p.ml_thumbnail && thumbMap[p.id]) p.ml_thumbnail = thumbMap[p.id] })
    }
  }

  return NextResponse.json(rows, {
    // Cache de 5 min no CDN; aceita até 10 min stale enquanto revalida em background
    headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' },
  })
}
