import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { devBypassLigado, personaPorChave } from '@/lib/auth/dev-personas'

/** Entrar como persona de desenvolvimento. Recusa (404) fora do modo dev. */
export async function POST(req: Request) {
  if (!devBypassLigado()) return NextResponse.json({ error: 'Não encontrado' }, { status: 404 })
  const senha = process.env.DEV_USER_PASSWORD
  if (!senha) return NextResponse.json({ error: 'DEV_USER_PASSWORD não definida' }, { status: 500 })
  const corpo = (await req.json().catch(() => ({}))) as { persona?: string }
  const persona = personaPorChave(corpo.persona)
  if (!persona) return NextResponse.json({ error: 'Persona inválida' }, { status: 400 })
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email: persona.email, password: senha })
  if (error) return NextResponse.json({ error: 'Falhou: rode npm run seed:dev para criar as personas.' }, { status: 401 })
  return NextResponse.json({ ok: true })
}
