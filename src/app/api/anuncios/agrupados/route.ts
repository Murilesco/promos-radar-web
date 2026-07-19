import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import type { AnuncioAgrupado, GrupoAnuncios, ProdutoResumo } from '@/lib/types'

export const dynamic = 'force-dynamic'

// Client com a service_role key — roda só no servidor.
function criarClienteServico() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

const LIMITE_ANUNCIOS = 500

// GET /api/anuncios/agrupados?q=termo
// Busca anúncios pelo texto do produto e agrupa por id_catalogo — uma seção
// por produto encontrado, mais uma seção final "sem produto vinculado" com
// os que ainda não têm id_catalogo. Usado na tela de curadoria (/alertas/novo).
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const termo = (searchParams.get('q') ?? '').trim()

  if (!termo) {
    return NextResponse.json({ grupos: [] })
  }

  const supabase = criarClienteServico()

  const palavras = termo.split(/\s+/).filter(Boolean)

  let queryPromos = supabase
    .from('promocoes')
    .select('id, produto, preco, data_criacao, loja_id, link, id_catalogo')

  for (const palavra of palavras) {
    queryPromos = queryPromos.ilike('produto', `%${palavra}%`)
  }

  const [{ data: promos, error: erroPromos }, { data: lojasData }] = await Promise.all([
    queryPromos.order('data_criacao', { ascending: false }).limit(LIMITE_ANUNCIOS),
    supabase.from('lojas').select('id, nome'),
  ])

  if (erroPromos) {
    console.error('Erro ao buscar anúncios agrupados:', erroPromos)
    return NextResponse.json({ erro: 'Erro ao consultar anúncios' }, { status: 500 })
  }

  const mapaLojas = Object.fromEntries(
    (lojasData ?? []).map((l: { id: number; nome: string }) => [l.id, l.nome])
  )

  const anuncios = promos ?? []

  // Ids de catálogo distintos presentes no resultado, pra buscar de uma vez
  const idsCatalogo = Array.from(
    new Set(anuncios.map((a) => a.id_catalogo).filter((id): id is number => id != null))
  )

  let produtosPorId: Record<number, ProdutoResumo> = {}
  if (idsCatalogo.length > 0) {
    const { data: produtosData } = await supabase
      .from('catalogo_produtos')
      .select('id, nome_canonico, categoria, marca')
      .in('id', idsCatalogo)

    produtosPorId = Object.fromEntries((produtosData ?? []).map((p) => [p.id, p as ProdutoResumo]))
  }

  // Agrupa por id_catalogo — null (ou produto não encontrado) vai pro grupo "sem produto"
  const gruposPorId = new Map<number, AnuncioAgrupado[]>()
  const semProduto: AnuncioAgrupado[] = []

  for (const a of anuncios) {
    const anuncioFormatado: AnuncioAgrupado = {
      id: a.id,
      produto: a.produto,
      preco: a.preco,
      data_criacao: a.data_criacao,
      loja_id: a.loja_id,
      loja_nome: a.loja_id != null ? mapaLojas[a.loja_id] ?? null : null,
      link: a.link,
    }

    if (a.id_catalogo != null && produtosPorId[a.id_catalogo]) {
      const lista = gruposPorId.get(a.id_catalogo) ?? []
      lista.push(anuncioFormatado)
      gruposPorId.set(a.id_catalogo, lista)
    } else {
      semProduto.push(anuncioFormatado)
    }
  }

  // A query já veio ordenada por data_criacao DESC, então o primeiro anúncio
  // de cada grupo já é o mais recente — usa isso pra ordenar os grupos entre si
  const grupos: GrupoAnuncios[] = Array.from(gruposPorId.entries())
    .map(([idCatalogo, listaAnuncios]) => ({
      produto: produtosPorId[idCatalogo],
      anuncios: listaAnuncios,
    }))
    .sort((a, b) => {
      const dataA = a.anuncios[0]?.data_criacao ?? ''
      const dataB = b.anuncios[0]?.data_criacao ?? ''
      return dataB.localeCompare(dataA)
    })

  // "Sem produto vinculado" sempre por último
  grupos.push({ produto: null, anuncios: semProduto })

  return NextResponse.json({ grupos })
}
