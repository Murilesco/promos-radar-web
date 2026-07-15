import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

// better-sqlite3 precisa do binário nativo do SO e do arquivo local do banco
// (G:\Meu Drive\VS Code\promos-radar\banco\promos.db) — só existe nesta
// máquina. Na Vercel (serverless) essas rotas respondem 501 em vez de
// derrubar a função.
const RODANDO_NA_VERCEL = Boolean(process.env.VERCEL)

const CAMINHO_SQLITE =
  process.env.PROMOS_RADAR_SQLITE_PATH ?? 'G:\\Meu Drive\\VS Code\\promos-radar\\banco\\promos.db'

// require() dinâmico (não import no topo do arquivo): evita que o Next
// tente resolver/empacotar o binário nativo em builds onde ele não existe.
function abrirBanco() {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const Database = require('better-sqlite3')
  return new Database(CAMINHO_SQLITE, { fileMustExist: true })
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

// GET /api/catalogo?q=termo — busca produtos no catálogo local por nome
export async function GET(request: Request) {
  if (RODANDO_NA_VERCEL) {
    return NextResponse.json({ erro: 'Funcionalidade disponível apenas localmente' }, { status: 501 })
  }

  const { searchParams } = new URL(request.url)
  const termo = (searchParams.get('q') ?? '').trim()

  if (!termo) {
    return NextResponse.json({ produtos: [] })
  }

  try {
    const db = abrirBanco()
    const produtos = db
      .prepare(
        `SELECT id, nome_canonico, categoria, subcategoria, marca, linha, variante
         FROM catalogo_produtos
         WHERE nome_canonico LIKE ?
         ORDER BY nome_canonico
         LIMIT 30`
      )
      .all(`%${termo}%`)
    db.close()

    return NextResponse.json({ produtos })
  } catch (erro) {
    console.error('Erro ao buscar catálogo:', erro)
    return NextResponse.json({ erro: 'Erro ao consultar o catálogo local' }, { status: 500 })
  }
}

// POST /api/catalogo — cria (sem id) ou atualiza (com id) um produto no catálogo local
export async function POST(request: Request) {
  if (RODANDO_NA_VERCEL) {
    return NextResponse.json({ erro: 'Funcionalidade disponível apenas localmente' }, { status: 501 })
  }

  const body = (await request.json()) as ProdutoCatalogoPayload
  const nomeCanonico = body.nome_canonico?.trim()

  if (!nomeCanonico) {
    return NextResponse.json({ erro: 'nome_canonico é obrigatório' }, { status: 400 })
  }

  const categoria = body.categoria ?? ''
  const subcategoria = body.subcategoria ?? ''
  const marca = body.marca ?? ''
  const linha = body.linha ?? ''
  const variante = body.variante ?? ''

  try {
    const db = abrirBanco()
    let produtoId = body.id ?? null

    if (produtoId) {
      db.prepare(
        `UPDATE catalogo_produtos
         SET nome_canonico = ?, categoria = ?, subcategoria = ?, marca = ?, linha = ?, variante = ?
         WHERE id = ?`
      ).run(nomeCanonico, categoria, subcategoria, marca, linha, variante, produtoId)
    } else {
      // INSERT OR IGNORE: nome_canonico é UNIQUE — se já existir (corrida com
      // outro usuário confirmando o mesmo produto novo), reaproveita o id
      db.prepare(
        `INSERT OR IGNORE INTO catalogo_produtos
           (nome_canonico, categoria, subcategoria, marca, linha, variante)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(nomeCanonico, categoria, subcategoria, marca, linha, variante)

      const linhaCriada = db
        .prepare(`SELECT id FROM catalogo_produtos WHERE nome_canonico = ?`)
        .get(nomeCanonico) as { id: number } | undefined

      produtoId = linhaCriada?.id ?? null
    }

    db.close()

    return NextResponse.json({ id: produtoId })
  } catch (erro) {
    console.error('Erro ao salvar produto no catálogo:', erro)
    return NextResponse.json({ erro: 'Erro ao salvar produto no catálogo local' }, { status: 500 })
  }
}
