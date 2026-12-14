/**
 * log — o log da aplicação: o que o dev registra para entender depois o que aconteceu.
 *
 *   import { log } from '@/lib/log'
 *   log.info('cadastros', 'item criado', { itemId: 123 })
 *   log.warn('email', 'cota perto do limite', { usado })
 *   log.error('sincronizacao', 'falhou', { erro })       // Error vira mensagem + stack
 *   log.debug('cadastros', 'estado calculado', { etapa })      // só aparece com LOG_LEVEL=debug em produção
 *
 * Para onde vai:
 *   - dev: terminal do `npm run dev` (ou console do navegador), em formato legível;
 *   - produção: uma linha JSON por chamada na saída do container;
 *     o servidor guarda essa saída (ver docs/guias/guia-do-dev.md, quando existir).
 *
 * Nível mínimo: LOG_LEVEL (debug | info | warn | error); sem ela, `info` em produção e
 * `debug` em dev.
 *
 * Não é auditoria (quem fez o quê, para o negócio: audit_log).
 * Nunca lança exceção: log não derruba o app.
 * Não registre senha, token nem dado pessoal além do necessário (LGPD).
 */

export type NivelLog = 'debug' | 'info' | 'warn' | 'error'

const ORDEM: Record<NivelLog, number> = { debug: 10, info: 20, warn: 30, error: 40 }

const EM_PRODUCAO = process.env.NODE_ENV === 'production'
const NO_NAVEGADOR = typeof window !== 'undefined'

function nivelMinimo(): number {
  const pedido = (process.env.LOG_LEVEL ?? '').toLowerCase()
  if (pedido in ORDEM) return ORDEM[pedido as NivelLog]
  return EM_PRODUCAO ? ORDEM.info : ORDEM.debug
}

/** Error → objeto serializável; objetos com ciclo não quebram o JSON. */
function paraJson(dados: unknown): string {
  const vistos = new WeakSet<object>()
  return JSON.stringify(dados, (_chave, valor: unknown) => {
    if (valor instanceof Error) {
      return { erro: valor.message, tipo: valor.name, stack: valor.stack?.split('\n').slice(0, 8).join('\n') }
    }
    if (typeof valor === 'bigint') return valor.toString()
    if (valor !== null && typeof valor === 'object') {
      if (vistos.has(valor)) return '[ciclo]'
      vistos.add(valor)
    }
    return valor
  })
}

/** A linha que vai para o log de produção (exportada para os testes). */
export function linhaJson(nivel: NivelLog, modulo: string, mensagem: string, dados?: unknown, agora = new Date()): string {
  return paraJson({
    ts: agora.toISOString(),
    nivel,
    modulo,
    msg: mensagem,
    ...(dados === undefined ? {} : { dados }),
    versao: (process.env.APP_COMMIT_SHA ?? '').slice(0, 7) || undefined,
  })
}

function escrever(nivel: NivelLog, modulo: string, mensagem: string, dados?: unknown): void {
  try {
    if (ORDEM[nivel] < nivelMinimo()) return
    const saida = nivel === 'error' ? console.error : nivel === 'warn' ? console.warn : console.log
    if (EM_PRODUCAO && !NO_NAVEGADOR) {
      saida(linhaJson(nivel, modulo, mensagem, dados))
    } else if (dados === undefined) {
      saida(`[${nivel}] ${modulo}: ${mensagem}`)
    } else {
      saida(`[${nivel}] ${modulo}: ${mensagem}`, dados)
    }
  } catch {
    // log nunca derruba o app
  }
}

export const log = {
  debug: (modulo: string, mensagem: string, dados?: unknown): void => escrever('debug', modulo, mensagem, dados),
  info: (modulo: string, mensagem: string, dados?: unknown): void => escrever('info', modulo, mensagem, dados),
  warn: (modulo: string, mensagem: string, dados?: unknown): void => escrever('warn', modulo, mensagem, dados),
  error: (modulo: string, mensagem: string, dados?: unknown): void => escrever('error', modulo, mensagem, dados),
}
