import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

// Client com a service_role key — roda só no servidor.
function criarClienteServico() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

// GET /api/anuncios?q=termo&sem_produto=true
// Busca anúncios no Supabase pelo texto do produto. Usado no Passo 1 quando
// a busca no catálogo não encontra nada — mostra os anúncios "órfãos" (sem
// id_catalogo) com esse texto, pra já aparecerem pré-carregados no Passo 2
// quando o usuário criar o produto novo.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const termo = (searchParams.get('q') ?? '').trim()
  const semProduto = searchParams.get('sem_produto') === 'true'

  if (!termo) {
    return NextResponse.json({ anuncios: [] })
  }

  const supabase = criarClienteServico()
  const palavras = termo.split(/\s+/).filter(Boolean)

  let query = supabase
    .from('promocoes')
    .select('id, produto, preco, data_criacao, loja_id, link')

  for (const palavra of palavras) {
    query = query.ilike('produto', `%${palavra}%`)
  }

  query = query.order('data_criacao', { ascending: false }).limit(50)

  if (semProduto) {
    query = query.is('id_catalogo', null)
  }

  const { data, error } = await query

  if (error) {
    console.error('Erro ao buscar anúncios:', error)
    return NextResponse.json({ erro: 'Erro ao consultar anúncios' }, { status: 500 })
  }

  return NextResponse.json({ anuncios: data ?? [] })
}
