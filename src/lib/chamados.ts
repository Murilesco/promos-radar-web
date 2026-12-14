/**
 * Chamados: o que vai junto, sozinho, quando alguém abre um chamado de uma página.
 * Função pura (sem acesso a window), para testar sem navegador. Guia: docs/guias/chamados.md
 */

export type TipoChamado = 'problema' | 'sugestao' | 'duvida'
export type StatusChamado = 'aberto' | 'em_andamento' | 'resolvido' | 'descartado'

export const TIPOS_CHAMADO: Record<TipoChamado, string> = { problema: 'Problema', sugestao: 'Sugestão', duvida: 'Dúvida' }
export const STATUS_CHAMADO: Record<StatusChamado, string> = {
  aberto: 'Aberto',
  em_andamento: 'Em andamento',
  resolvido: 'Resolvido',
  descartado: 'Descartado',
}

/** Limites iguais aos da tabela `chamados` (migration 0010). */
export const LIMITE_DESCRICAO = 4000
export const MINIMO_DESCRICAO = 3
const LIMITE_PAGINA = 500
const LIMITE_NAVEGADOR = 300

/** Parâmetros do endereço que nunca devem ser gravados (nomes comparados sem diferenciar maiúsculas). */
const PARAMETROS_SENSIVEIS = /^(token|code|senha|password|access_token|refresh_token|id_token|apikey|api_key|secret|key|state)$/i

export interface EntradaContexto {
  /** Caminho + busca da página, como `location.pathname + location.search` (a âncora `#` é ignorada). */
  caminho: string
  largura?: number
  altura?: number
  navegador?: string
  versao?: string | null
}

export interface ContextoChamado {
  pagina: string
  contexto: {
    largura?: number
    altura?: number
    navegador?: string
    versao: string
  }
}

/** Tira do endereço os parâmetros sensíveis e a âncora; corta no limite da coluna. */
export function limparCaminho(caminho: string): string {
  const semAncora = caminho.split('#')[0] || '/'
  const i = semAncora.indexOf('?')
  if (i === -1) return semAncora.slice(0, LIMITE_PAGINA)
  const base = semAncora.slice(0, i)
  const busca = new URLSearchParams(semAncora.slice(i + 1))
  const mantidos = new URLSearchParams()
  busca.forEach((valor, nome) => {
    if (!PARAMETROS_SENSIVEIS.test(nome)) mantidos.append(nome, valor)
  })
  const resto = mantidos.toString()
  return (resto ? `${base}?${resto}` : base).slice(0, LIMITE_PAGINA)
}

function inteiroPositivo(n: number | undefined): number | undefined {
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.round(n) : undefined
}

/** Monta `pagina` e `contexto` do chamado. Versão ausente vira «dev». */
export function montarContexto(entrada: EntradaContexto): ContextoChamado {
  const versao = entrada.versao?.trim() || 'dev'
  const navegador = entrada.navegador?.trim().slice(0, LIMITE_NAVEGADOR) || undefined
  return {
    pagina: limparCaminho(entrada.caminho),
    contexto: {
      largura: inteiroPositivo(entrada.largura),
      altura: inteiroPositivo(entrada.altura),
      navegador,
      versao,
    },
  }
}

/** Mensagem de erro de validação (ou null se pode enviar), antes de ir ao banco. */
export function validarDescricao(descricao: string): string | null {
  const t = descricao.trim()
  if (t.length < MINIMO_DESCRICAO) return `Conte um pouco mais (pelo menos ${MINIMO_DESCRICAO} letras).`
  if (t.length > LIMITE_DESCRICAO) return `O texto passou de ${LIMITE_DESCRICAO} letras. Resuma um pouco.`
  return null
}
