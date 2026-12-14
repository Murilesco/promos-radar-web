import { NextResponse } from 'next/server'
import { exigirPermissao } from '@/lib/auth/exigir-permissao'
import { createServiceClient } from '@/lib/supabase/server'
import { log } from '@/lib/log'
import { MAX_IDS, lerIds } from '@/lib/promos/validar'

export const dynamic = 'force-dynamic'

/**
 * POST { ids, produtoId } — liga os anúncios ao produto; produtoId = null desliga (volta para «sem produto»).
 * Chave de serviço (justificativa): promocoes é do pipeline e não tem política de escrita para usuários;
 * a permissão «curadoria/editar» é conferida no banco antes.
 *
 * Se PROMOS_RADAR_API_LOCAL_URL estiver definida (só no PC do pipeline), repassa ao api_local.py para o
 * SQLite local acompanhar. Na Vercel ela não existe e nada é tentado.
 */
export async function POST(req: Request) {
  const p = await exigirPermissao('curadoria', 'editar')
  if (!p.ok) return p.resposta
  const corpo = (await req.json().catch(() => ({}))) as { ids?: unknown; produtoId?: unknown }
  const ids = lerIds(corpo.ids)
  if (!ids) return NextResponse.json({ erro: `Envie de 1 a ${MAX_IDS} ids de anúncio.` }, { status: 400 })
  const produtoId = corpo.produtoId === null ? null : Number(corpo.produtoId)
  if (produtoId !== null && !(Number.isInteger(produtoId) && produtoId > 0)) {
    return NextResponse.json({ erro: 'produtoId inválido.' }, { status: 400 })
  }

  const sb = createServiceClient()
  if (produtoId !== null) {
    const { data } = await sb.from('catalogo_produtos').select('id').eq('id', produtoId).maybeSingle()
    if (!data) return NextResponse.json({ erro: 'Produto não encontrado.' }, { status: 404 })
  }
  const { error } = await sb.from('promocoes').update({ id_catalogo: produtoId }).in('id', ids)
  if (error) {
    log.error('curadoria', 'falha ao (des)vincular anúncios', { erro: error.message })
    return NextResponse.json({ erro: 'Não foi possível salvar o vínculo.' }, { status: 500 })
  }
  log.info('curadoria', produtoId === null ? 'anúncios desvinculados' : 'anúncios vinculados', { qtd: ids.length, produtoId, quem: p.quem.userId })

  const apiLocal = process.env.PROMOS_RADAR_API_LOCAL_URL
  if (apiLocal) {
    const caminho = produtoId === null ? '/desvincular' : '/vincular'
    await fetch(`${apiLocal}${caminho}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(produtoId === null ? { ids } : { ids, produtoId }),
      signal: AbortSignal.timeout(8000), // /vincular consulta o Supabase de novo: ~4 s no teste local
    }).catch((e: unknown) => log.warn('curadoria', 'api_local.py não respondeu (SQLite local não acompanhou)', { erro: e }))
  }
  return NextResponse.json({ alterados: ids.length })
}
