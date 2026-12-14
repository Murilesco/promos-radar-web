/**
 * Busca avançada da Grade: várias condições (campo + operador + valor) ligadas por E («todas») ou OU («qualquer uma»).
 * Regras puras, sem React. O estado vai no endereço (param `av`), que é entrada do usuário: tudo é revalidado
 * contra a config (campo conhecido, operador permitido para o tipo, valor no formato certo).
 */
import { dataIsoValida, limparTermoBusca } from './consulta'
import type { GradeOpcao } from './tipos'

export type TipoCampoAvancado = 'texto' | 'numero' | 'data' | 'opcoes'
export type OperadorAvancado = 'contem' | 'igual' | 'maiorIgual' | 'menorIgual'

export interface GradeCampoAvancado {
  id: string
  label: string
  /** Coluna do banco. */
  campo: string
  tipo: TipoCampoAvancado
  opcoes?: GradeOpcao[]
}

export interface CondicaoAvancada { campo: string; op: OperadorAvancado; valor: string }
export interface BuscaAvancada { modo: 'e' | 'ou'; condicoes: CondicaoAvancada[] }

export const MAX_CONDICOES = 6
export const BUSCA_AVANCADA_VAZIA: BuscaAvancada = { modo: 'e', condicoes: [] }

export const OPERADORES: Record<TipoCampoAvancado, { op: OperadorAvancado; rotulo: string }[]> = {
  texto: [{ op: 'contem', rotulo: 'contém' }, { op: 'igual', rotulo: 'é igual a' }],
  numero: [{ op: 'igual', rotulo: '=' }, { op: 'maiorIgual', rotulo: '≥' }, { op: 'menorIgual', rotulo: '≤' }],
  data: [{ op: 'maiorIgual', rotulo: 'a partir de' }, { op: 'menorIgual', rotulo: 'até' }],
  opcoes: [{ op: 'igual', rotulo: 'é' }],
}

const PG: Record<OperadorAvancado, string> = { contem: 'ilike', igual: 'eq', maiorIgual: 'gte', menorIgual: 'lte' }

/** Expressão PostgREST de UMA condição (`campo.op.valor`), ou null se inválida/incompleta. */
export function condicaoParaPostgrest(c: CondicaoAvancada, campos: readonly GradeCampoAvancado[]): string | null {
  const f = campos.find((x) => x.id === c.campo)
  if (!f || !OPERADORES[f.tipo].some((o) => o.op === c.op)) return null
  const v = c.valor.trim()
  if (!v) return null
  switch (f.tipo) {
    case 'texto': {
      const t = limparTermoBusca(v)
      if (!t) return null
      return c.op === 'contem' ? `${f.campo}.ilike.*${t}*` : `${f.campo}.eq.${t}`
    }
    case 'numero':
      return Number.isFinite(Number(v)) ? `${f.campo}.${PG[c.op]}.${Number(v)}` : null
    case 'data':
      return dataIsoValida(v) ? `${f.campo}.${PG[c.op]}.${v}` : null
    case 'opcoes':
      return f.opcoes?.some((o) => o.value === v) ? `${f.campo}.eq.${v}` : null
  }
}

/**
 * Expressões `.or()` a aplicar na consulta. «E» = uma expressão por condição (cada `.or()` com uma só vira AND entre elas);
 * «OU» = uma única expressão com todas separadas por vírgula.
 */
export function expressoesAvancadas(b: BuscaAvancada, campos: readonly GradeCampoAvancado[]): string[] {
  const exprs = b.condicoes.slice(0, MAX_CONDICOES).map((c) => condicaoParaPostgrest(c, campos)).filter((x): x is string => !!x)
  if (!exprs.length) return []
  return b.modo === 'ou' ? [exprs.join(',')] : exprs
}

export const temBuscaAvancada = (b: BuscaAvancada, campos: readonly GradeCampoAvancado[]) => expressoesAvancadas(b, campos).length > 0

/** Texto curto para o endereço. */
export const avancadaParaUrl = (b: BuscaAvancada): string => (b.condicoes.length ? JSON.stringify([b.modo, ...b.condicoes.map((c) => [c.campo, c.op, c.valor])]) : '')

/** Lê o param `av`; ignora o que for inválido (campo/operador desconhecido, formato errado). */
export function avancadaDaUrl(texto: string | null, campos: readonly GradeCampoAvancado[]): BuscaAvancada {
  if (!texto) return BUSCA_AVANCADA_VAZIA
  try {
    const bruto: unknown = JSON.parse(texto)
    if (!Array.isArray(bruto)) return BUSCA_AVANCADA_VAZIA
    const [modo, ...resto] = bruto as unknown[]
    const condicoes: CondicaoAvancada[] = []
    for (const r of resto.slice(0, MAX_CONDICOES)) {
      if (!Array.isArray(r) || r.length !== 3 || r.some((x) => typeof x !== 'string')) continue
      const [campo, op, valor] = r as [string, OperadorAvancado, string]
      const f = campos.find((x) => x.id === campo)
      if (!f || !OPERADORES[f.tipo].some((o) => o.op === op)) continue
      condicoes.push({ campo, op, valor: valor.slice(0, 80) })
    }
    return { modo: modo === 'ou' ? 'ou' : 'e', condicoes }
  } catch {
    return BUSCA_AVANCADA_VAZIA
  }
}
