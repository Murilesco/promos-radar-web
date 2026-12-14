import { NextResponse } from 'next/server'
import { exigirPermissao } from '@/lib/auth/exigir-permissao'
import { createServiceClient } from '@/lib/supabase/server'
import { log } from '@/lib/log'

export const dynamic = 'force-dynamic'

/**
 * POST — refaz a view materializada catalogo_com_ofertas (a home passa a mostrar os vínculos novos).
 * Chave de serviço (justificativa): refresh_catalogo_view é função de manutenção do pipeline, sem GRANT para
 * usuários; a permissão «curadoria/editar» é conferida no banco antes.
 */
export async function POST() {
  const p = await exigirPermissao('curadoria', 'editar')
  if (!p.ok) return p.resposta
  const { error } = await createServiceClient().rpc('refresh_catalogo_view')
  if (error) {
    log.error('curadoria', 'falha ao atualizar a view do catálogo', { erro: error.message })
    return NextResponse.json({ erro: 'Não foi possível atualizar o catálogo.' }, { status: 500 })
  }
  log.info('curadoria', 'view do catálogo atualizada', { quem: p.quem.userId })
  return NextResponse.json({ ok: true })
}
