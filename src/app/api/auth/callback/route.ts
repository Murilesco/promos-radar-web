import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { caminhoInternoSeguro } from '@/lib/auth/rotas'

/**
 * Volta do link enviado por e-mail (confirmação de cadastro, «esqueci a senha»):
 * troca o código pela sessão (PKCE) e leva a pessoa ao destino interno pedido.
 */
export async function GET(req: NextRequest) {
  const { searchParams, origin: origemDoPedido } = new URL(req.url)
  // Atrás de um proxy reverso o endereço do pedido pode ser o interno (localhost:3000): em produção, defina NEXT_PUBLIC_APP_URL.
  const origin = (process.env.NEXT_PUBLIC_APP_URL || origemDoPedido).replace(/\/$/, '')
  const code = searchParams.get('code')
  const destino = caminhoInternoSeguro(searchParams.get('proximo'))
  if (!code) return NextResponse.redirect(`${origin}/login?erro=link_invalido`)
  const supabase = await createClient()
  const { error } = await supabase.auth.exchangeCodeForSession(code)
  if (error) return NextResponse.redirect(`${origin}/login?erro=link_expirado`)
  return NextResponse.redirect(`${origin}${destino}`)
}
