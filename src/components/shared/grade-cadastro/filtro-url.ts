/**
 * Estado da grade no endereço (para link, voltar do navegador e F5 não perderem a busca).
 *   ?q=maria&p=2&t=50&o=nome&d=desc&f_status=ativo
 * O endereço é entrada do usuário: tudo é validado contra a config da grade; o que não casar é ignorado.
 */
import { avancadaDaUrl, avancadaParaUrl, BUSCA_AVANCADA_VAZIA } from './busca-avancada'
import { TAMANHOS_PAGINA, limparTermoBusca, type ParametrosGrade } from './consulta'
import type { GradeConfig, GradeLinha } from './tipos'

const PREFIXO_FILTRO = 'f_'

export function estadoInicial<R extends GradeLinha>(cfg: GradeConfig<R>): ParametrosGrade {
  const filtros: Record<string, string> = {}
  for (const f of cfg.filtros) if (f.valorInicial) filtros[f.id] = f.valorInicial
  return { pagina: 1, tamanho: TAMANHOS_PAGINA[0], busca: '', ordem: cfg.ordemPadrao, filtros, avancada: BUSCA_AVANCADA_VAZIA }
}

/** Lê o estado do endereço (`search` sem o «?» ou com). Devolve o estado inicial para o que faltar/for inválido. */
export function estadoDaUrl<R extends GradeLinha>(search: string, cfg: GradeConfig<R>): ParametrosGrade {
  const p = new URLSearchParams(search)
  const base = estadoInicial(cfg)
  if (![...p.keys()].length) return base

  const pagina = Number.parseInt(p.get('p') ?? '', 10)
  const tamanho = Number.parseInt(p.get('t') ?? '', 10)
  const col = p.get('o')
  const dir = p.get('d')
  const colunaOrdenavel = col ? cfg.colunas.find((c) => c.ordenarPor === col) : undefined

  const filtros: Record<string, string> = {}
  for (const f of cfg.filtros) {
    const v = p.get(PREFIXO_FILTRO + f.id)
    if (v === null || v === '') continue // ausente ou limpo de propósito
    filtros[f.id] = f.tipo === 'opcoes' ? (f.opcoes?.some((o) => o.value === v) ? v : '') : v.slice(0, 80)
    if (!filtros[f.id]) delete filtros[f.id]
  }
  const temFiltroNaUrl = cfg.filtros.some((f) => p.has(PREFIXO_FILTRO + f.id))

  return {
    pagina: Number.isFinite(pagina) && pagina >= 1 ? pagina : 1,
    tamanho: (TAMANHOS_PAGINA as readonly number[]).includes(tamanho) ? tamanho : base.tamanho,
    busca: limparTermoBusca(p.get('q') ?? '').slice(0, 80),
    ordem: colunaOrdenavel ? { col: col as string, dir: dir === 'desc' ? 'desc' : 'asc' } : base.ordem,
    filtros: temFiltroNaUrl ? filtros : base.filtros,
    avancada: avancadaDaUrl(p.get('av'), cfg.camposAvancados ?? []),
  }
}

/** Monta o endereço (sem o «?»); só grava o que difere do estado inicial, para o link ficar curto. */
export function estadoParaUrl<R extends GradeLinha>(e: ParametrosGrade, cfg: GradeConfig<R>): string {
  const base = estadoInicial(cfg)
  const p = new URLSearchParams()
  if (e.busca) p.set('q', e.busca)
  if (e.pagina > 1) p.set('p', String(e.pagina))
  if (e.tamanho !== base.tamanho) p.set('t', String(e.tamanho))
  if (e.ordem.col !== base.ordem.col || e.ordem.dir !== base.ordem.dir) { p.set('o', e.ordem.col); p.set('d', e.ordem.dir) }
  // filtros: se diferem do inicial, grava TODOS (inclusive os limpos, como vazio) para o endereço mandar.
  const igual = cfg.filtros.every((f) => (e.filtros[f.id] ?? '') === (base.filtros[f.id] ?? ''))
  if (!igual) for (const f of cfg.filtros) p.set(PREFIXO_FILTRO + f.id, e.filtros[f.id] ?? '')
  const av = avancadaParaUrl(e.avancada ?? BUSCA_AVANCADA_VAZIA)
  if (av) p.set('av', av)
  return p.toString()
}
