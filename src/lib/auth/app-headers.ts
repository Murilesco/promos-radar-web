/**
 * Identidade injetada pelo filtro de entrada (src/proxy.ts) depois de conferir o token.
 *
 * Em rota de API:
 *   const quem = lerIdentidade(req.headers)
 *   if (!quem) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
 *
 * Segurança: o proxy APAGA esses cabeçalhos de todo pedido que chega de fora e só os recoloca
 * depois de validar o token. Nunca confie neles em rota que o proxy não cobre.
 */
export const APP_USER_ID_HEADER = 'x-app-user-id'
export const APP_USER_EMAIL_HEADER = 'x-app-user-email'

export interface Identidade {
  /** auth.users.id (= usuarios.id) */
  userId: string
  userEmail: string
}

/** Lê os cabeçalhos injetados. Função pura; devolve null se faltar algum. */
export function lerIdentidade(headers: Headers): Identidade | null {
  const userId = headers.get(APP_USER_ID_HEADER)
  const userEmail = headers.get(APP_USER_EMAIL_HEADER)
  if (!userId || !userEmail) return null
  return { userId, userEmail }
}

/** Remove qualquer cabeçalho de identidade vindo de fora (anti-falsificação). */
export function limparCabecalhosDeIdentidade(headers: Headers): void {
  headers.delete(APP_USER_ID_HEADER)
  headers.delete(APP_USER_EMAIL_HEADER)
}
