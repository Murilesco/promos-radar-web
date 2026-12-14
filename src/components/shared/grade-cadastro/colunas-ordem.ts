/** Ordem das colunas visíveis (regras puras; a tela só liga o arrastar a isto). */

/** Move a coluna `id` para a posição da coluna `alvo` (a que ela «toma o lugar»). Ids desconhecidos: devolve a lista igual. */
export function moverColuna(ids: readonly string[], id: string, alvo: string): string[] {
  const de = ids.indexOf(id)
  const para = ids.indexOf(alvo)
  if (de < 0 || para < 0 || de === para) return [...ids]
  const r = [...ids]
  r.splice(de, 1)
  r.splice(para, 0, id)
  return r
}

/** Desloca uma posição (teclado): -1 esquerda, +1 direita. Nas pontas não faz nada. */
export function deslocarColuna(ids: readonly string[], id: string, passo: -1 | 1): string[] {
  const i = ids.indexOf(id)
  const j = i + passo
  if (i < 0 || j < 0 || j >= ids.length) return [...ids]
  const r = [...ids]
  ;[r[i], r[j]] = [r[j], r[i]]
  return r
}

/** Lista salva (pode ter id que não existe mais ou faltar coluna nova) → ids válidos, sem repetição; vazio = usa o padrão. */
export function ordemValida(salva: unknown, existentes: readonly string[]): string[] {
  if (!Array.isArray(salva)) return []
  const vistos = new Set<string>()
  const r: string[] = []
  for (const id of salva) if (typeof id === 'string' && existentes.includes(id) && !vistos.has(id)) { vistos.add(id); r.push(id) }
  return r
}
