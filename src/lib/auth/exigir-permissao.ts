import 'server-only'
import { NextResponse } from 'next/server'
import { headers } from 'next/headers'
import type { SupabaseClient } from '@supabase/supabase-js'
import { lerIdentidade, type Identidade } from '@/lib/auth/app-headers'
import type { Acao } from '@/lib/auth/permissoes'
import { createClient } from '@/lib/supabase/server'
import { log } from '@/lib/log'

export type ResultadoPermissao =
  | { ok: true; quem: Identidade; supabase: SupabaseClient }
  | { ok: false; resposta: NextResponse }

/**
 * Porta de rota de API que muda dado ou usa a chave de serviço: confere login (cabeçalhos do proxy)
 * e a permissão no BANCO (fn_tem_permissao, com o token da pessoa). Sem as duas, devolve 401/403.
 *
 *   const p = await exigirPermissao('curadoria', 'editar')
 *   if (!p.ok) return p.resposta
 */
export async function exigirPermissao(modulo: string, acao: Acao): Promise<ResultadoPermissao> {
  const quem = lerIdentidade(await headers())
  if (!quem) {
    return { ok: false, resposta: NextResponse.json({ erro: 'Entre na sua conta.', code: 'UNAUTHENTICATED' }, { status: 401 }) }
  }
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('fn_tem_permissao', { p_modulo: modulo, p_acao: acao })
  if (error) {
    log.error('permissao', 'falha ao conferir permissão', { modulo, acao, erro: error.message })
    return { ok: false, resposta: NextResponse.json({ erro: 'Não foi possível conferir a permissão.' }, { status: 500 }) }
  }
  if (data !== true) {
    return { ok: false, resposta: NextResponse.json({ erro: 'Sem permissão para esta ação.', code: 'FORBIDDEN' }, { status: 403 }) }
  }
  return { ok: true, quem, supabase }
}

/** Só login (sem módulo): rotas da própria pessoa, como os alertas dela. */
export async function exigirLogin(): Promise<{ ok: true; quem: Identidade } | { ok: false; resposta: NextResponse }> {
  const quem = lerIdentidade(await headers())
  if (!quem) return { ok: false, resposta: NextResponse.json({ erro: 'Entre na sua conta.', code: 'UNAUTHENTICATED' }, { status: 401 }) }
  return { ok: true, quem }
}
