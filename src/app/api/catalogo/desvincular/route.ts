import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

const RODANDO_NA_VERCEL = Boolean(process.env.VERCEL)

const CAMINHO_SQLITE =
  process.env.PROMOS_RADAR_SQLITE_PATH ?? 'G:\\Meu Drive\\VS Code\\promos-radar\\banco\\promos.db'

// Client com a service_role key: roda só no servidor, contorna o RLS de
// "promocoes" pra conseguir gravar id_catalogo = NULL nas linhas desmarcadas
// pelo usuário (a chave anônima não teria permissão de UPDATE).
function criarClienteServico() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

// POST /api/catalogo/desvincular { ids: number[] }
// Desvincula os anúncios (id_catalogo = NULL) no Supabase e, se estiver
// rodando localmente, também no SQLite (promocoes_v2).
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

  // SQLite local — só existe fora da Vercel. Se falhar, não derruba a
  // requisição: o Supabase (fonte da tela) já foi atualizado; o SQLite local
  // se realinha no próximo ciclo dos agentes de classificação.
  if (!RODANDO_NA_VERCEL) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const Database = require('better-sqlite3')
      const db = new Database(CAMINHO_SQLITE, { fileMustExist: true })
      const placeholders = ids.map(() => '?').join(', ')
      db.prepare(`UPDATE promocoes_v2 SET id_catalogo = NULL WHERE id IN (${placeholders})`).run(...ids)
      db.close()
    } catch (erro) {
      console.error('Erro ao desvincular no SQLite local:', erro)
    }
  }

  return NextResponse.json({ desvinculados: ids.length })
}
