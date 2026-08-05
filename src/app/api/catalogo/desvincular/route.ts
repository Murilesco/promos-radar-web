import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

const API_LOCAL_URL = process.env.PROMOS_RADAR_API_LOCAL_URL ?? 'http://localhost:5001'

// Client com a service_role key: roda só no servidor, contorna o RLS de
// "promocoes" pra conseguir gravar id_catalogo = NULL nas linhas desmarcadas
// pelo usuário (a chave anônima não teria permissão de UPDATE).
function criarClienteServico() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

// POST /api/catalogo/desvincular { ids: number[] }
// Desvincula os anúncios (id_catalogo = NULL) no Supabase e, via o servidor
// local (tools/api_local.py, ver G:\Meu Drive\VS Code\promos-radar), também
// no SQLite (promocoes_v2) — necessário pra sobreviver ao próximo ciclo dos
// agentes de matching, que trabalham direto no SQLite e reverteriam o
// desvínculo se ele existisse só no Supabase. Só funciona quando o
// api_local.py está rodando na mesma máquina (dev local); na Vercel o fetch
// pra localhost falha e é ignorado, só logado.
export async function POST(request: Request) {
  const body = await request.json()
  const ids: number[] = Array.isArray(body.ids) ? body.ids.filter((id: unknown) => typeof id === 'number') : []

  if (ids.length === 0) {
    return NextResponse.json({ desvinculados: 0 })
  }

  // Supabase — é a fonte que a tela de revisão (Passo 2) usa para exibir os anúncios
  const supabase = criarClienteServico()
  const { error: erroSupabase } = await supabase.from('promocoes').update({ id_catalogo: null }).in('id', ids)

  if (erroSupabase) {
    console.error('Erro ao desvincular no Supabase:', erroSupabase)
    return NextResponse.json({ erro: 'Erro ao desvincular no Supabase' }, { status: 500 })
  }

  try {
    const controlador = new AbortController()
    const timeoutId = setTimeout(() => controlador.abort(), 5000)
    const respostaLocal = await fetch(`${API_LOCAL_URL}/desvincular`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids }),
      signal: controlador.signal,
    })
    clearTimeout(timeoutId)
    if (!respostaLocal.ok) {
      console.error('api_local /desvincular respondeu com erro:', await respostaLocal.text())
    }
  } catch (erro) {
    console.error('Erro ao desvincular no SQLite local (api_local.py indisponível):', erro)
  }

  return NextResponse.json({ desvinculados: ids.length })
}
