/**
 * Grade de cadastros — regras puras da consulta paginada (sem React). Testadas em consulta.test.ts.
 *
 * Contagem exata (a estimativa ignoraria RLS e filtro), desempate sempre por id (sem ele o `.range()`
 * repete ou pula linha entre páginas) e termo de busca limpo dos caracteres que quebram o `.or()` do PostgREST.
 */

import { BUSCA_AVANCADA_VAZIA, expressoesAvancadas, type BuscaAvancada, type GradeCampoAvancado } from './busca-avancada'
import type { GradeFiltro, GradeOrdem } from './tipos'

export const TAMANHOS_PAGINA = [20, 50, 100] as const
export type TamanhoPagina = (typeof TAMANHOS_PAGINA)[number]

/** Mínimo de letras para a busca ir ao servidor. */
export const BUSCA_MINIMO = 2

/**
 * Limpa o termo para o filtro `ilike` dentro de `.or()`: tira o que o PostgREST lê como sintaxe
 * (`, ( ) . * " \ :`) e os curingas do LIKE (`% _`). Espaços repetidos viram um.
 */
export function limparTermoBusca(termo: string): string {
  return termo
    .replace(/[,().*"\\:%_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Expressão do `.or()` para buscar o termo em várias colunas, ou null se não há o que buscar. */
export function filtroBuscaOr(campos: readonly string[], termo: string): string | null {
  const t = limparTermoBusca(termo)
  if (t.length < BUSCA_MINIMO || campos.length === 0) return null
  return campos.map((c) => `${c}.ilike.*${t}*`).join(',')
}

/** Intervalo do `.range()` (inclusivo) da página `pagina` (começa em 1). */
export function intervaloPagina(pagina: number, tamanho: number): { de: number; ate: number } {
  const p = Math.max(1, Math.floor(pagina))
  const de = (p - 1) * tamanho
  return { de, ate: de + tamanho - 1 }
}

/** Texto do rodapé, «1 a 20 de 253 registros». */
export function textoRegistros(
  pagina: number, tamanho: number, total: number, naPagina: number, aproximado = false,
): string {
  if (total === 0 && naPagina === 0) return 'Nenhum registro'
  const { de } = intervaloPagina(pagina, tamanho)
  const ini = de + 1
  const fim = de + naPagina
  // Contagem estimada: o total pode ficar abaixo do que já se viu — nunca mostrar menos que o fim.
  const t = aproximado ? Math.max(total, fim) : total
  return `${ini} a ${fim} de ${aproximado ? '≈ ' : ''}${t} ${t === 1 ? 'registro' : 'registros'}`
}

export function totalPaginas(total: number, tamanho: number): number {
  return Math.max(1, Math.ceil(total / tamanho))
}

/** Formato AAAA-MM-DD válido (filtro «a partir de»). */
export function dataIsoValida(v: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))
}

/** Data de N dias atrás em AAAA-MM-DD (período padrão das listas grandes). */
export function diasAtras(n: number, hoje: Date = new Date()): string {
  const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - n)
  const p = (x: number) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/**
 * Ordens a aplicar, já com o desempate por `id` (quando a ordem principal não é o id).
 * `desempate` (opcional) troca a coluna do desempate — fonte sem `id` pode usar outra coluna única, ou várias:
 * cada uma que ainda não está na ordem entra no fim, crescente, na ordem dada.
 */
export function ordensComDesempate(
  ordem: GradeOrdem,
  desempate: string | readonly string[] = 'id',
): { col: string; asc: boolean }[] {
  const lista = [ordem, ...(ordem.entao ?? [])].map((o) => ({ col: o.col, asc: o.dir === 'asc' }))
  const colunas: readonly string[] = typeof desempate === 'string' ? [desempate] : desempate
  for (const col of colunas) {
    if (!lista.some((o) => o.col === col)) lista.push({ col, asc: true })
  }
  return lista
}

/** Escapa um valor para CSV (separador `;`, como o Excel em pt-BR abre). */
export function celulaCsv(v: string): string {
  // Texto que o Excel leria como fórmula (=, +, -, @, tab) ganha um apóstrofo na frente.
  // Número (ex.: -5, +3,2) segue número.
  const seguro = /^[=+\-@\t\r]/.test(v) && !/^[+-]?\d[\d.,]*$/.test(v) ? `'${v}` : v
  return /[";\n\r]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro
}

export function montarCsv(cabecalho: string[], linhas: string[][]): string {
  return [cabecalho, ...linhas].map((l) => l.map(celulaCsv).join(';')).join('\r\n')
}

/** Baixa o CSV no navegador (com BOM, para o Excel abrir os acentos). */
export function baixarCsv(nome: string, conteudo: string): void {
  const blob = new Blob(['﻿' + conteudo], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  URL.revokeObjectURL(url)
}

/** Parâmetros da consulta (estado da grade). */
export interface ParametrosGrade {
  pagina: number
  tamanho: number
  busca: string
  ordem: GradeOrdem
  /** Valor de cada filtro, por id do filtro. Vazio = filtro desligado. */
  filtros: Record<string, string>
  /** Busca avançada (condições E/OU). Ausente = desligada. */
  avancada?: BuscaAvancada
}

/** Chave estável dos parâmetros (vai na queryKey e decide quando zerar a seleção). */
export function chaveParametros(p: ParametrosGrade): string {
  return JSON.stringify([p.pagina, p.tamanho, limparTermoBusca(p.busca), p.ordem.col, p.ordem.dir, p.filtros, p.avancada ?? BUSCA_AVANCADA_VAZIA])
}

/** O mínimo que precisamos do construtor de consulta do supabase (permite testar sem banco). */
export interface ConsultaLike {
  or(expr: string): this
  is(coluna: string, valor: null): this
  eq(coluna: string, valor: string): this
  gte(coluna: string, valor: string): this
  ilike(coluna: string, padrao: string): this
  order(coluna: string, opts: { ascending: boolean }): this
}

/** Aplica busca, filtros, «somente vazios» e ordenação (com desempate). Paginação (`range`) fica com quem chama. */
export function aplicarConsulta<Q extends ConsultaLike>(
  q: Q,
  cfg: { buscaCampos: string[]; filtros: GradeFiltro[]; camposAvancados?: GradeCampoAvancado[]; somenteVazios?: string[]; desempate?: string | readonly string[] },
  p: Pick<ParametrosGrade, 'busca' | 'ordem' | 'filtros' | 'avancada'>,
): Q {
  let r = q
  for (const col of cfg.somenteVazios ?? []) r = r.is(col, null)
  const or = filtroBuscaOr(cfg.buscaCampos, p.busca)
  if (or) r = r.or(or)
  for (const f of cfg.filtros) {
    const v = (p.filtros[f.id] ?? '').trim()
    if (!v) continue
    if (f.tipo === 'opcoes') {
      // só aceita valor que está na lista (o valor vem do endereço, que é entrada do usuário)
      if (f.opcoes?.some((o) => o.value === v)) r = r.eq(f.campo, v)
    } else if (f.tipo === 'texto') {
      const t = limparTermoBusca(v)
      if (t.length >= BUSCA_MINIMO) r = r.ilike(f.campo, `%${t}%`)
    } else if (f.tipo === 'aPartirDe') {
      if (dataIsoValida(v)) r = r.gte(f.campo, v)
    }
  }
  for (const expr of expressoesAvancadas(p.avancada ?? BUSCA_AVANCADA_VAZIA, cfg.camposAvancados ?? [])) r = r.or(expr)
  for (const o of ordensComDesempate(p.ordem, cfg.desempate)) r = r.order(o.col, { ascending: o.asc })
  return r
}
