/**
 * Regras puras de rota do filtro de entrada (testáveis sem Next).
 */

/** `/login` casa só `/login`; `/api/publico/*` casa tudo que começa com `/api/publico/`. */
export function rotaPublica(pathname: string, publicas: readonly string[]): boolean {
  return publicas.some((r) => (r.endsWith('/*') ? pathname === r.slice(0, -2) || pathname.startsWith(r.slice(0, -1)) : pathname === r))
}

export type Decisao = 'passar' | 'login' | 'negar' | 'ir-para-painel'

/**
 * O que fazer com o pedido.
 *  - 'passar'          segue (pública, ou logado)
 *  - 'login'           página privada sem sessão → redireciona para /login
 *  - 'negar'           API privada sem sessão → 401 em JSON
 *  - 'ir-para-painel'  já logado abrindo /login → manda para dentro
 */
export function decidir(args: { pathname: string; logado: boolean; publicas: readonly string[] }): Decisao {
  const { pathname, logado, publicas } = args
  if (pathname === '/login' && logado) return 'ir-para-painel'
  if (rotaPublica(pathname, publicas)) return 'passar'
  if (logado) return 'passar'
  return pathname.startsWith('/api/') ? 'negar' : 'login'
}

/**
 * Aceita só caminho interno do próprio site (evita «open redirect»: /login?proximo=https://site-do-golpe).
 * Devolve `padrao` para qualquer coisa suspeita.
 */
export function caminhoInternoSeguro(valor: string | null | undefined, padrao = '/inicio'): string {
  if (!valor) return padrao
  if (!valor.startsWith('/')) return padrao
  if (valor.startsWith('//') || valor.startsWith('/\\')) return padrao
  if (/[\u0000-\u001f]/.test(valor)) return padrao
  return valor
}
