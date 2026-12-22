/** Fábrica única das chaves do React Query do domínio de promoções (invalidação cirúrgica). */
export const PROMOS_KEYS = {
  produtos: (busca: string, ordem: string) => ['promos', 'produtos', { busca, ordem }] as const,
  historico: (busca: string) => ['promos', 'historico', { busca }] as const,
  alertas: () => ['promos', 'alertas'] as const,
  curadoria: (termo: string) => ['promos', 'curadoria', termo] as const,
  catalogoBusca: (termo: string) => ['promos', 'catalogo-busca', termo] as const,
}
