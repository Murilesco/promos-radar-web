/**
 * Personas do «modo desenvolvimento» (entrar sem digitar senha). SÓ funciona com
 * NODE_ENV=development E DEV_AUTH_BYPASS=true. São usuários REAIS do banco local
 * (criados por `npm run seed:dev`), então o token e a RLS são de verdade.
 */
export const DEV_PERSONAS = [
  { chave: 'admin', email: 'admin@exemplo.local', papel: 'admin', rotulo: 'Administrador' },
  { chave: 'usuario', email: 'usuario@exemplo.local', papel: 'usuario', rotulo: 'Usuário comum' },
] as const

export type ChavePersona = (typeof DEV_PERSONAS)[number]['chave']

export const devBypassLigado = (env: Record<string, string | undefined> = process.env): boolean =>
  env.NODE_ENV === 'development' && env.DEV_AUTH_BYPASS === 'true'

export const personaPorChave = (chave: unknown) => DEV_PERSONAS.find((p) => p.chave === chave) ?? null
