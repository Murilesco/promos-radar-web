import { NextResponse } from 'next/server'
import { lerIdentidade } from '@/lib/auth/app-headers'

/** Exemplo de rota protegida: devolve quem está logado (identidade conferida pelo proxy). */
export async function GET(req: Request) {
  const quem = lerIdentidade(req.headers)
  if (!quem) return NextResponse.json({ error: 'Não autenticado', code: 'UNAUTHENTICATED' }, { status: 401 })
  return NextResponse.json(quem)
}
