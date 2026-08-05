import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

const RODANDO_NA_VERCEL = Boolean(process.env.VERCEL)

// Nota: até esta correção o fallback apontava para
// "G:\Meu Drive\VS Code\promos-radar\banco\promos.db", que não existe — o
// banco real vive em C:\promos-radar-banco\promos.db. Isso fazia esta
// gravação local falhar silenciosamente (capturada pelo catch abaixo).
const CAMINHO_SQLITE = process.env.PROMOS_RADAR_SQLITE_PATH ?? 'C:\\promos-radar-banco\\promos.db'

// Espelha /api/catalogo/desvincular, mas no sentido contrário: usado quando
// o usuário cria um produto novo a partir de anúncios "órfãos" (sem
// id_catalogo) encontrados no Passo 1 — precisa linká-los ao produto recém
// criado, não desvincular.
function criarClienteServico() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

// POST /api/catalogo/vincular { ids: number[], produtoId: number }
// Vincula os anúncios (id_catalogo = produtoId) no Supabase e, se estiver
// rodando localmente, também no SQLite (promocoes_v2).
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

  if (!RODANDO_NA_VERCEL) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const Database = require('better-sqlite3')
      const db = new Database(CAMINHO_SQLITE, { fileMustExist: true })
      const placeholders = ids.map(() => '?').join(', ')
      db.prepare(`UPDATE promocoes_v2 SET id_catalogo = ? WHERE id IN (${placeholders})`).run(produtoId, ...ids)
      db.close()
    } catch (erro) {
      console.error('Erro ao vincular no SQLite local:', erro)
    }
  }

  return NextResponse.json({ vinculados: ids.length })
}
