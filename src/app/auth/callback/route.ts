import { NextResponse, type NextRequest } from 'next/server'

/**
 * Endereço de volta do login do Google que já está liberado no Supabase e no Google (site antigo).
 * Só repassa para /api/auth/callback, que troca o código pela sessão; assim não é preciso mexer nas listas.
 */
export function GET(req: NextRequest) {
  const destino = new URL('/api/auth/callback', req.url)
  req.nextUrl.searchParams.forEach((valor, chave) => destino.searchParams.set(chave, valor))
  return NextResponse.redirect(destino)
}
