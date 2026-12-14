import { NextResponse, type NextRequest } from 'next/server'
import { exigirPermissao } from '@/lib/auth/exigir-permissao'
import { createServiceClient } from '@/lib/supabase/server'
import { log } from '@/lib/log'

export const dynamic = 'force-dynamic'

/*
 * Catálogo na curadoria. Chave de serviço (justificativa): catalogo_produtos é tabela do pipeline Python e não
 * tem política de escrita para usuários; a permissão «curadoria» é conferida no banco (fn_tem_permissao) antes.
 */

const COLUNAS = 'id, nome_canonico, categoria, subcategoria, marca, linha, variante'

/** GET ?id=123 (um produto, para editar) ou ?q=termo (até 30 por nome). */
export async function GET(req: NextRequest) {
  const p = await exigirPermissao('curadoria', 'ver')
  if (!p.ok) return p.resposta
  const sb = createServiceClient()
  const id = Number(req.nextUrl.searchParams.get('id'))
  if (Number.isInteger(id) && id > 0) {
    const { data, error } = await sb.from('catalogo_produtos').select(COLUNAS).eq('id', id).maybeSingle()
    if (error) return NextResponse.json({ erro: 'Não foi possível ler o produto.' }, { status: 500 })
    if (!data) return NextResponse.json({ erro: 'Produto não encontrado.' }, { status: 404 })
    return NextResponse.json({ produto: data })
  }
  const termo = (req.nextUrl.searchParams.get('q') ?? '').trim().replace(/[%_\\]/g, '').slice(0, 120)
  if (termo.length < 3) return NextResponse.json({ produtos: [] })
  const { data, error } = await sb.from('catalogo_produtos').select(COLUNAS).ilike('nome_canonico', `%${termo}%`).order('nome_canonico').limit(30)
  if (error) return NextResponse.json({ erro: 'Não foi possível consultar o catálogo.' }, { status: 500 })
  return NextResponse.json({ produtos: data ?? [] })
}

interface Corpo {
  id?: unknown
  nome_canonico?: unknown
  categoria?: unknown
  subcategoria?: unknown
  marca?: unknown
  linha?: unknown
  variante?: unknown
}

const texto = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 200) : null)

/** POST — cria (sem id) ou atualiza (com id) um produto. Criar com nome já existente reaproveita o id. */
export async function POST(req: Request) {
  const corpo = (await req.json().catch(() => ({}))) as Corpo
  const id = Number(corpo.id)
  const editar = Number.isInteger(id) && id > 0
  const p = await exigirPermissao('curadoria', editar ? 'editar' : 'criar')
  if (!p.ok) return p.resposta
  const nome = texto(corpo.nome_canonico)
  if (!nome) return NextResponse.json({ erro: 'O nome do produto é obrigatório.' }, { status: 400 })
  const registro = {
    nome_canonico: nome,
    categoria: texto(corpo.categoria),
    subcategoria: texto(corpo.subcategoria),
    marca: texto(corpo.marca),
    linha: texto(corpo.linha),
    variante: texto(corpo.variante),
  }
  const sb = createServiceClient()
  const r = editar
    ? await sb.from('catalogo_produtos').update(registro).eq('id', id).select('id').single()
    : await sb.from('catalogo_produtos').upsert(registro, { onConflict: 'nome_canonico' }).select('id').single()
  if (r.error) {
    log.error('curadoria', 'falha ao salvar produto', { erro: r.error.message, quem: p.quem.userId })
    const duplicado = r.error.code === '23505'
    return NextResponse.json({ erro: duplicado ? 'Já existe outro produto com esse nome.' : 'Não foi possível salvar o produto.' }, { status: duplicado ? 409 : 500 })
  }
  log.info('curadoria', editar ? 'produto editado' : 'produto criado', { id: r.data.id, quem: p.quem.userId })
  return NextResponse.json({ id: r.data.id as number })
}
