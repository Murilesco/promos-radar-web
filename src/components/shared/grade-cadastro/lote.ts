/**
 * Executor do lote da Grade de cadastros: roda o caminho canônico da entidade item a item, EM SEQUÊNCIA
 * (nada de disparar tudo de uma vez), pula quem a regra recusa e nunca para no primeiro erro.
 */

import type { GradePode } from './tipos'

export type EstadoItem = 'pendente' | 'ok' | 'erro' | 'pulado'

export interface ResultadoItem {
  id: string
  nome: string
  estado: EstadoItem
  mensagem?: string
}

function mensagemDe(e: unknown): string {
  if (e instanceof Error) return e.message
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message)
  return String(e)
}

export async function executarLote<R>(opts: {
  linhas: R[]
  idDe: (l: R) => string
  nomeDe: (l: R) => string
  checar: (l: R) => GradePode
  executar: (l: R) => Promise<void>
  onProgresso?: (itens: ResultadoItem[]) => void
}): Promise<ResultadoItem[]> {
  const itens: ResultadoItem[] = opts.linhas.map((l) => ({ id: opts.idDe(l), nome: opts.nomeDe(l), estado: 'pendente' }))
  const publicar = () => opts.onProgresso?.(itens.map((i) => ({ ...i })))
  publicar()
  for (let i = 0; i < opts.linhas.length; i++) {
    const l = opts.linhas[i]
    const pode = opts.checar(l)
    if (pode !== true) {
      itens[i] = { ...itens[i], estado: 'pulado', mensagem: pode }
    } else {
      try {
        await opts.executar(l)
        itens[i] = { ...itens[i], estado: 'ok' }
      } catch (e) {
        itens[i] = { ...itens[i], estado: 'erro', mensagem: mensagemDe(e) }
      }
    }
    publicar()
  }
  return itens
}

export function resumoLote(itens: ResultadoItem[]): { ok: number; erro: number; pulado: number } {
  return {
    ok: itens.filter((i) => i.estado === 'ok').length,
    erro: itens.filter((i) => i.estado === 'erro').length,
    pulado: itens.filter((i) => i.estado === 'pulado').length,
  }
}

// ─── Editar em lote com vários campos ─────────────────

/** Um campo que a pessoa preencheu no formulário de lote (os em «Não alterar» não entram). */
export interface AlteracaoLote {
  campo: string
  label: string
  valor: string
}

/** Valor digitado/escolhido é aceitável para o campo? Texto = motivo (mostrado no formulário). */
export function validarValorLote(
  campo: { tipo?: 'opcoes' | 'numero'; min?: number; max?: number; opcoes: { value: string }[]; todos?: { value: string } },
  valor: string,
): GradePode {
  if (campo.tipo === 'numero') {
    const n = Number(valor)
    if (valor.trim() === '' || !Number.isInteger(n)) return 'Digite um número inteiro.'
    if (campo.min !== undefined && n < campo.min) return `O menor valor aceito é ${campo.min}.`
    if (campo.max !== undefined && n > campo.max) return `O maior valor aceito é ${campo.max}.`
    return true
  }
  return campo.opcoes.some((o) => o.value === valor) ? true : 'Escolha um valor da lista.'
}

/**
 * Para UM item: quais alterações aplicar e quais pular (com o motivo da regra de hoje). Se todas
 * forem puladas, o item inteiro fica «pulado» no resultado do lote.
 */
export function planejarItemLote<R>(
  linha: R,
  alteracoes: AlteracaoLote[],
  aceita: (linha: R, campo: string, valor: string) => GradePode,
): { aplicar: AlteracaoLote[]; pulados: string[] } {
  const aplicar: AlteracaoLote[] = []
  const pulados: string[] = []
  for (const a of alteracoes) {
    const pode = aceita(linha, a.campo, a.valor)
    if (pode === true) aplicar.push(a)
    else pulados.push(`${a.label}: ${pode}`)
  }
  return { aplicar, pulados }
}
