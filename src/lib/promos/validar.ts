/** Validação de entradas das rotas de curadoria. */

export const MAX_IDS = 500

/** Lista de ids de anúncio válida (inteiros positivos, sem repetição, até MAX_IDS) ou null. */
export function lerIds(valor: unknown): number[] | null {
  if (!Array.isArray(valor) || valor.length === 0 || valor.length > MAX_IDS) return null
  const ids = [...new Set(valor)]
  return ids.every((id) => Number.isInteger(id) && (id as number) > 0) ? (ids as number[]) : null
}
