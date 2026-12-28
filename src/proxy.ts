/**
 * Filtro de entrada (proxy do Next 16): roda antes de toda página e rota de API.
 *  1. apaga cabeçalhos de identidade vindos de fora (anti-falsificação);
 *  2. lê a sessão (cookie), renovando-a se o token expirou e o refresh ainda vale;
 *  3. confere o token localmente (jwt-local) — sem ir ao servidor de login;
 *  4. injeta x-app-user-id / x-app-user-email para as rotas;
 *  5. decide: passa, manda para /login ou responde 401 (regras puras em lib/auth/rotas.ts).
 * Rotas abertas ficam em app.config.ts (rotasPublicas).
 */
import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { appConfig } from '../app.config'
import { APP_USER_EMAIL_HEADER, APP_USER_ID_HEADER, limparCabecalhosDeIdentidade } from '@/lib/auth/app-headers'
import { jwksDoSupabase, verificarJwt, type UsuarioDoToken } from '@/lib/auth/jwt-local'
import { decidir } from '@/lib/auth/rotas'
import { log } from '@/lib/log'

type CookieParaGravar = { name: string; value: string; options: CookieOptions }

async function usuarioDaSessao(req: NextRequest, cookiesParaGravar: CookieParaGravar[]): Promise<UsuarioDoToken | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const chave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  // Supabase nuvem: chave pública (JWKS). JWT_SECRET só para projeto com chave legada HS256.
  const segredo = process.env.JWT_SECRET || undefined
  if (!url || !chave) return null
  // Sem cookie de sessão = anônimo, sem custo nenhum.
  if (!req.cookies.getAll().some((c) => c.name.startsWith('sb-') && c.name.includes('-auth-token'))) return null

  const supabase = createServerClient(url, chave, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (lista) => {
        cookiesParaGravar.push(...lista)
      },
    },
  })
  // getSession lê o cookie (junta cookies em pedaços) e renova se expirou; a confiança vem da conferência abaixo.
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.access_token) {
    log.warn('auth', 'cookie de sessão sem sessão legível')
    return null
  }
  try {
    return await verificarJwt(session.access_token, {
      jwks: segredo ? undefined : jwksDoSupabase(url),
      segredo,
      emissor: process.env.JWT_ISSUER || undefined,
    })
  } catch (e) {
    // sessão presente mas recusada: só o motivo vai ao log (nunca o token), para achar configuração errada
    log.warn('auth', 'token de sessão recusado', { motivo: e instanceof Error ? `${e.name}: ${e.message}` : String(e) })
    return null
  }
}

export async function proxy(req: NextRequest) {
  const cabecalhos = new Headers(req.headers)
  limparCabecalhosDeIdentidade(cabecalhos)

  const novosCookies: CookieParaGravar[] = []
  const usuario = await usuarioDaSessao(req, novosCookies)
  const { pathname } = req.nextUrl

  const decisao = decidir({ pathname, logado: !!usuario, publicas: appConfig.rotasPublicas })

  let resposta: NextResponse
  if (decisao === 'negar') {
    resposta = NextResponse.json({ error: 'Não autenticado', code: 'UNAUTHENTICATED' }, { status: 401 })
  } else if (decisao === 'login') {
    const destino = new URL('/login', req.url)
    destino.searchParams.set('proximo', pathname + req.nextUrl.search)
    resposta = NextResponse.redirect(destino)
  } else if (decisao === 'ir-para-painel') {
    resposta = NextResponse.redirect(new URL('/inicio', req.url))
  } else {
    if (usuario) {
      cabecalhos.set(APP_USER_ID_HEADER, usuario.id)
      cabecalhos.set(APP_USER_EMAIL_HEADER, usuario.email ?? '')
    }
    resposta = NextResponse.next({ request: { headers: cabecalhos } })
  }
  // sessão renovada: grava o cookie novo na resposta
  for (const { name, value, options } of novosCookies) resposta.cookies.set(name, value, options)
  return resposta
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|gif|webp|ico|css|js|map|txt|woff2?)$).*)'],
}
