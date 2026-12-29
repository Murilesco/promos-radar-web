import { diaLocal } from '@/lib/datas'
import type { Oferta } from './tipos'

/** Abaixo disto a oferta quase sempre é leitura errada (cupom, frete, preço da unidade). Igual à migration 0021. */
const PRECO_MINIMO = 5
/** Oferta abaixo de 1/4 do preço comum do produto é preço impossível («Mala Samsonite» de R$ 440 por R$ 0,01). */
const FRACAO_DA_MEDIANA = 0.25

/**
 * Tira as ofertas com preço impossível (a mesma regra do melhor_preco da vista, migration 0021). Oferta sem preço
 * fica: não entra no cálculo e quem a usa já a ignora.
 */
export function semPrecoImpossivel<T extends { preco: number | null }>(ofertas: T[]): T[] {
  const precos = ofertas.map((o) => o.preco).filter((p): p is number => p !== null && p > 0).sort((a, b) => a - b)
  if (precos.length === 0) return ofertas
  const meio = Math.floor(precos.length / 2)
  const mediana = precos.length % 2 ? precos[meio]! : (precos[meio - 1]! + precos[meio]!) / 2
  const piso = Math.max(PRECO_MINIMO, mediana * FRACAO_DA_MEDIANA)
  return ofertas.filter((o) => o.preco === null || o.preco >= piso)
}

export interface PontoHistorico {
  /** 'YYYY-MM-DD' no fuso do negócio */
  dia: string
  menor: number
}

/**
 * Menor preço por dia (fuso do negócio), do mais antigo ao mais novo, só dos últimos `dias` (null = tudo).
 * Um ponto por dia deixa o gráfico legível mesmo com centenas de ofertas no mesmo dia.
 */
export function serieMenorPrecoPorDia(ofertas: Pick<Oferta, 'preco' | 'data_criacao'>[], dias: number | null, agora: number = Date.now()): PontoHistorico[] {
  const limite = dias === null ? -Infinity : agora - dias * 86_400_000
  const porDia = new Map<string, number>()
  for (const o of ofertas) {
    if (o.preco === null || o.preco <= 0 || !o.data_criacao) continue
    const t = new Date(o.data_criacao).getTime()
    if (Number.isNaN(t) || t < limite) continue
    const dia = diaLocal(t)
    const atual = porDia.get(dia)
    if (atual === undefined || o.preco < atual) porDia.set(dia, o.preco)
  }
  return [...porDia.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([dia, menor]) => ({ dia, menor }))
}

export interface PrecoVisto {
  preco: number
  data_criacao: string
  loja_nome: string | null
}

export interface ResumoHistorico {
  /** menor preço de toda a história (no empate, o mais recente) */
  menor: PrecoVisto
  /** oferta mais recente */
  ultimo: PrecoVisto
  /** preço do meio de todas as ofertas: não se deixa puxar por um preço errado muito alto ou muito baixo */
  mediana: number
  /** o último preço comparado com a mediana; null com menos de 3 ofertas (pouco histórico para julgar) */
  avaliacao: 'abaixo' | 'na_media' | 'acima' | null
}

/** Faixa em torno da mediana que ainda conta como «na média» (5% para cada lado). */
const FAIXA_MEDIA = 0.05

/** Resumo para a pessoa julgar se o preço é bom, como no histórico do Buscapé. null sem nenhuma oferta com preço. */
export function resumirHistorico(ofertas: Pick<Oferta, 'preco' | 'data_criacao' | 'loja_nome'>[]): ResumoHistorico | null {
  const validas = ofertas
    .filter((o): o is PrecoVisto => o.preco !== null && o.preco > 0 && !!o.data_criacao && !Number.isNaN(new Date(o.data_criacao).getTime()))
    .map((o) => ({ preco: o.preco, data_criacao: o.data_criacao, loja_nome: o.loja_nome }))
  if (validas.length === 0) return null
  const quando = (o: PrecoVisto) => new Date(o.data_criacao).getTime()
  const ultimo = validas.reduce((a, b) => (quando(b) > quando(a) ? b : a))
  const menor = validas.reduce((a, b) => (b.preco < a.preco || (b.preco === a.preco && quando(b) > quando(a)) ? b : a))
  const precos = validas.map((o) => o.preco).sort((a, b) => a - b)
  const meio = Math.floor(precos.length / 2)
  const mediana = precos.length % 2 ? precos[meio]! : (precos[meio - 1]! + precos[meio]!) / 2
  let avaliacao: ResumoHistorico['avaliacao'] = null
  if (validas.length >= 3) {
    avaliacao = ultimo.preco < mediana * (1 - FAIXA_MEDIA) ? 'abaixo' : ultimo.preco > mediana * (1 + FAIXA_MEDIA) ? 'acima' : 'na_media'
  }
  return { menor, ultimo, mediana, avaliacao }
}

const RE_COMBO = /(\bcombo\b|\bkit\b| \+ )/i
const RE_ACESSORIO = /\b(capa|capinha|case|pel[ií]cula|protetor|skin|suporte|cabo|carregador|controle|refil|adaptador)\b/i

/**
 * Anúncio que cita o produto mas não é ele sozinho: combo («Smart TV + Soundbar Q990H») ou acessório («Controle para
 * Soundbar Q990H»). Fica fora do menor preço e da média, senão o controle de R$ 52 vira «menor preço da Q990H».
 * Se a própria busca pede combo/acessório («controle q990h»), o anúncio conta normalmente.
 */
export function ehComboOuAcessorio(texto: string | null, busca: string): boolean {
  if (!texto) return false
  if (RE_COMBO.test(texto) && !RE_COMBO.test(` ${busca} `)) return true
  return RE_ACESSORIO.test(texto) && !RE_ACESSORIO.test(busca)
}

/** Nome para o título: o texto de anúncio mais frequente, sem o «(Lançamento 2026)» e o «| De» do fim. */
export function nomeDoProduto(termo: string, ofertas: Pick<Oferta, 'produto'>[]): string {
  const contagem = new Map<string, number>()
  for (const o of ofertas) {
    const nome = (o.produto ?? '').replace(/^\s*\([^)]*\)\s*/, '').replace(/\s*\|\s*[^|]*$/, '').trim()
    if (nome) contagem.set(nome, (contagem.get(nome) ?? 0) + 1)
  }
  const melhor = [...contagem.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
  return melhor && melhor.length <= 140 ? melhor : termo
}
