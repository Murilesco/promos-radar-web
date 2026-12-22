/**
 * Configuração central do app. Cada projeto novo começa editando ESTE arquivo
 * (e as variáveis de ambiente), não o código espalhado.
 *
 * APP_NOME / APP_SLUG vêm de variáveis de ambiente (ver .env.example):
 *   APP_NOME  — nome que aparece para o usuário (título da aba, cabeçalho)
 *   APP_SLUG  — identificador técnico: minúsculas, sem espaço (chave do tema, nomes de container)
 */
export const appConfig = {
  nome: process.env.NEXT_PUBLIC_APP_NOME || process.env.APP_NOME || 'Promos Radar',
  slug: process.env.NEXT_PUBLIC_APP_SLUG || process.env.APP_SLUG || 'promos-radar',
  descricao: 'Compare preços e receba alertas de promoções de várias lojas.',
  /** Rotas abertas, sem login (src/proxy.ts). Aceita caminho exato ou prefixo com «/*». */
  rotasPublicas: ['/', '/login', '/redefinir-senha', '/produto/*', '/api/auth/*', '/auth/callback', '/api/produtos', '/api/historico'] as readonly string[],
} as const

export type AppConfig = typeof appConfig
