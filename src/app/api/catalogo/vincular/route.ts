import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

const API_LOCAL_URL = process.env.PROMOS_RADAR_API_LOCAL_URL ?? 'http://localhost:5001'

function criarClienteServico() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

// POST /api/catalogo/vincular { ids: number[], produtoId: number }
// Vincula os anúncios (id_catalogo = produtoId) no Supabase e, via o
// servidor local (tools/api_local.py, ver G:\Meu Drive\VS Code\promos-radar),
// também no SQLite (promocoes_v2). produtoId é o id do catalogo_produtos do
// SUPABASE (é de lá que a busca da tela de curadoria lê) — o api_local.py
// traduz pro id equivalente no catalogo_produtos LOCAL via nome_canonico,
// já que os dois bancos têm numeração de catálogo totalmente independente.
// Só funciona quando o api_local.py está rodando na mesma máquina (dev
// local); na Vercel o fetch pra localhost falha e é ignorado, só logado.
export async function POST(request: Request) {
  const body = await request.json()
  const ids: number[] = Array.isArray(body.ids) ? body.ids.filter((id: unknown) => typeof id === 'number') : []
  const produtoId: number | undefined = typeof body.produtoId === 'number' ? body.produtoId : undefined

  if (ids.length === 0 || !produtoId) {
    return NextResponse.json({ vinculados: 0 })
  }

  const supabase = criarClienteServico()
  const { error: erroSupabase } = await supabase
    .from('promocoes')
    .update({ id_catalogo: produtoId })
    .in('id', ids)

  if (erroSupabase) {
    console.error('Erro ao vincular no Supabase:', erroSupabase)
    return NextResponse.json({ erro: 'Erro ao vincular no Supabase' }, { status: 500 })
  }

  try {
    const controlador = new AbortController()
    // /vincular no api_local.py faz uma consulta extra ao Supabase pra
    // traduzir o id do catálogo (ver _traduzir_id_supabase_para_local) —
    // no teste local isso levou ~4s, por isso o timeout mais folgado que
    // o do /desvincular.
    const timeoutId = setTimeout(() => controlador.abort(), 8000)
    const respostaLocal = await fetch(`${API_LOCAL_URL}/vincular`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids, produtoId }),
      signal: controlador.signal,
    })
    clearTimeout(timeoutId)
    if (!respostaLocal.ok) {
      console.error('api_local /vincular respondeu com erro:', await respostaLocal.text())
    }
  } catch (erro) {
    console.error('Erro ao vincular no SQLite local (api_local.py indisponível):', erro)
  }

  return NextResponse.json({ vinculados: ids.length })
}
