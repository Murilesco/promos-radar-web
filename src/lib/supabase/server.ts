import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL!
const anon = () => process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

/**
 * Cliente de SERVIDOR com o token do usuário (cookies): a RLS do banco vale.
 * É o que toda rota nova deve usar.
 */
export async function createClient() {
  const jar = await cookies()
  return createServerClient(url(), anon(), {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(lista) {
        try {
          lista.forEach(({ name, value, options }) => jar.set(name, value, options))
        } catch {
          // em Server Component não dá para gravar cookie: o proxy já renova a sessão
        }
      },
    },
  })
}

/**
 * Cliente com a chave de SERVIÇO: IGNORA a RLS. Só em código de servidor e com justificativa por escrito
 * no comentário de quem chama (ex.: tarefa agendada, rotina administrativa). Nunca devolva dados sem
 * antes conferir a permissão de quem pediu. Se a tabela tem lixeira, filtre deleted_at.
 */
export function createServiceClient() {
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!chave) throw new Error('SUPABASE_SERVICE_ROLE_KEY ausente')
  return createSupabaseClient(url(), chave, { auth: { persistSession: false, autoRefreshToken: false } })
}
