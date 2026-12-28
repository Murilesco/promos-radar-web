/**
 * Conferência LOCAL do token de login, sem ir ao servidor de login a cada pedido.
 * Custa microssegundos; o servidor de login só é chamado para renovar a sessão (e, no modo JWKS,
 * para baixar as chaves públicas uma vez — ficam em cache). Ver docs/decisoes/002-jwt-local.md.
 *
 * Dois modos (o projeto usa um):
 *  - **JWKS** (Supabase nuvem com chaves assimétricas): assinatura ES256/RS256 conferida com a chave
 *    pública publicada em <SUPABASE_URL>/auth/v1/.well-known/jwks.json. Não há segredo no app.
 *  - **Segredo** (GoTrue próprio ou Supabase com chave legada): HS256 com JWT_SECRET.
 *
 * Confere: assinatura, expiração, audiência «authenticated», papel «authenticated», presença do sub
 * (id do usuário) e, se informado, o emissor. Só aceita os algoritmos do modo escolhido: «alg: none»
 * ou algoritmo trocado é recusado. Falha = o chamador responde 401. Não há «plano B» que aceite token inválido.
 */
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose'

export interface UsuarioDoToken {
  id: string
  email: string | null
  role: string
}

export interface OpcoesJwt {
  /** Segredo HS256 (modo segredo). */
  segredo?: string
  /** Conjunto de chaves públicas (modo JWKS). Tem prioridade sobre o segredo. */
  jwks?: JWTVerifyGetKey
  /** Emissor esperado (ex.: https://<projeto>.supabase.co/auth/v1). Sem valor, o emissor não é conferido. */
  emissor?: string
}

const cacheJwks = new Map<string, JWTVerifyGetKey>()

/** Chaves públicas do Supabase, baixadas uma vez por processo (o jose renova sozinho quando a chave gira). */
export function jwksDoSupabase(urlSupabase: string): JWTVerifyGetKey {
  // trim: a variável da Vercel chegou com BOM (U+FEFF) no início e o servidor recusava todo login (28/12/2026)
  const url = `${urlSupabase.trim().replace(/\/+$/, '')}/auth/v1/.well-known/jwks.json`
  let conjunto = cacheJwks.get(url)
  if (!conjunto) {
    conjunto = createRemoteJWKSet(new URL(url), { timeoutDuration: 5000, cooldownDuration: 30_000 })
    cacheJwks.set(url, conjunto)
  }
  return conjunto
}

export async function verificarJwt(token: string, { segredo, jwks, emissor }: OpcoesJwt): Promise<UsuarioDoToken> {
  const comuns = { audience: 'authenticated', ...(emissor ? { issuer: emissor } : {}) }
  let payload
  if (jwks) {
    ;({ payload } = await jwtVerify(token, jwks, { ...comuns, algorithms: ['ES256', 'RS256'] }))
  } else if (segredo) {
    ;({ payload } = await jwtVerify(token, new TextEncoder().encode(segredo), { ...comuns, algorithms: ['HS256'] }))
  } else {
    throw new Error('Nem JWKS nem JWT_SECRET configurados: não é possível conferir o token.')
  }
  if (typeof payload.sub !== 'string' || !payload.sub) throw new Error('Token sem sub (id do usuário).')
  if (payload.role !== 'authenticated') throw new Error('Token não é de usuário logado.')
  return {
    id: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : null,
    role: payload.role,
  }
}
