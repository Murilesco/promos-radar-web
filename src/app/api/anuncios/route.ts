import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { buscarAnunciosPorTermo } from '@/lib/buscaAnuncios'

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

  const { data, error } = await buscarAnunciosPorTermo(supabase, termo, {
    colunas: 'id, produto, preco, data_criacao, loja_id, link',
    limite: 50,
    semProduto,
  })

  if (error) {
    console.error('Erro ao buscar anúncios:', error)
    return NextResponse.json({ erro: 'Erro ao consultar anúncios' }, { status: 500 })
  }

  return NextResponse.json({ anuncios: data ?? [] })
}
