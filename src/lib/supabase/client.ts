import { createBrowserClient } from '@supabase/ssr'

/** Cliente do NAVEGADOR (usa a chave pública anon; a sessão fica em cookie, que o proxy lê). */
export const createClient = () =>
  createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)

let unico: ReturnType<typeof createClient> | null = null
/**
 * Cliente único do navegador, criado só na primeira chamada (dentro de efeito/ação). Use este em componentes:
 * criar o cliente durante a renderização quebraria o build, que não tem as variáveis do backend.
 */
export const getClient = () => (unico ??= createClient())
