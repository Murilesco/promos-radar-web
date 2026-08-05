import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

// Client com a service_role key — roda só no servidor. O catálogo foi
// migrado do SQLite local para o Supabase (2026-07), então esta rota não
// depende mais do computador local nem do better-sqlite3.
function criarClienteServico() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

interface ProdutoCatalogoPayload {
  id?: number | null
  nome_canonico: string
  categoria?: string
  subcategoria?: string
  marca?: string
  linha?: string
  variante?: string
}

// GET /api/catalogo?q=termo — busca produtos no catálogo (Supabase) por nome
// GET /api/catalogo?id=123 — busca um produto específico (usado na edição)
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  const termo = (searchParams.get('q') ?? '').trim()

  const supabase = criarClienteServico()

  if (id) {
    const { data, error } = await supabase
      .from('catalogo_produtos')
      .select('id, nome_canonico, categoria, subcategoria, marca, linha, variante')
      .eq('id', Number(id))
      .single()

    if (error) {
      console.error('Erro ao buscar produto do catálogo:', error)
      return NextResponse.json({ erro: 'Erro ao consultar o catálogo' }, { status: 500 })
    }

    return NextResponse.json({ produto: data })
  }

  if (!termo) {
    return NextResponse.json({ produtos: [] })
  }

  const { data, error } = await supabase
    .from('catalogo_produtos')
    .select('id, nome_canonico, categoria, subcategoria, marca, linha, variante')
    .ilike('nome_canonico', `%${termo}%`)
    .order('nome_canonico')
    .limit(30)

  if (error) {
    console.error('Erro ao buscar catálogo:', error)
    return NextResponse.json({ erro: 'Erro ao consultar o catálogo' }, { status: 500 })
  }

  return NextResponse.json({ produtos: data ?? [] })
}

// POST /api/catalogo — cria (sem id) ou atualiza (com id) um produto no catálogo
export async function POST(request: Request) {
  const body = (await request.json()) as ProdutoCatalogoPayload
  const nomeCanonico = body.nome_canonico?.trim()

  if (!nomeCanonico) {
    return NextResponse.json({ erro: 'nome_canonico é obrigatório' }, { status: 400 })
  }

  const registro = {
    nome_canonico: nomeCanonico,
    categoria: body.categoria || null,
    subcategoria: body.subcategoria || null,
    marca: body.marca || null,
    linha: body.linha || null,
    variante: body.variante || null,
  }

  const supabase = criarClienteServico()

  try {
    if (body.id) {
      const { error } = await supabase.from('catalogo_produtos').update(registro).eq('id', body.id)
      if (error) throw error
      return NextResponse.json({ id: body.id })
    }

    // upsert por nome_canonico: se outro usuário já criou o mesmo produto
    // nesse meio tempo (UNIQUE em nome_canonico), reaproveita o id existente
    // em vez de duplicar
    const { data, error } = await supabase
      .from('catalogo_produtos')
      .upsert(registro, { onConflict: 'nome_canonico' })
      .select('id')
      .single()

    if (error) throw error
    return NextResponse.json({ id: data?.id ?? null })
  } catch (erro) {
    console.error('Erro ao salvar produto no catálogo:', erro)
    return NextResponse.json({ erro: 'Erro ao salvar produto no catálogo' }, { status: 500 })
  }
}
