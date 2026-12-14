/**
 * Busca por texto nas tabelas de promoções via PostgREST.
 *
 * O filtro `.or('coluna.ilike.%x%,...')` é texto que o PostgREST interpreta: vírgula, parêntese, ponto,
 * aspas e asterisco dentro da palavra mudam o filtro (injeção de filtro). Por isso toda palavra digitada
 * passa por `palavrasDaBusca` antes de entrar num `.or()`.
 */
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'

/** Quebra o texto em palavras seguras para filtro: sem caracteres de sintaxe, com 2+ letras, no máximo 8. */
export function palavrasDaBusca(texto: string): string[] {
  return texto
    .normalize('NFC')
    .replace(/[,().:"'*%\\{}[\]]/g, ' ')
    .split(/\s+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 1)
    .slice(0, 8)
}

/** Cláusula `or` do PostgREST: a palavra aparece em alguma das colunas (ilike, sem diferenciar maiúsculas). */
export function clausulaEmColunas(palavra: string, colunas: string[]): string {
  return colunas.map((c) => `${c}.ilike.%${palavra}%`).join(',')
}

/** Cláusula `or` para a palavra INTEIRA no texto do anúncio (início, meio, fim ou exato). */
export function clausulaPalavraInteira(palavra: string, coluna = 'produto'): string {
  return [`${coluna}.ilike.% ${palavra} %`, `${coluna}.ilike.${palavra} %`, `${coluna}.ilike.% ${palavra}`, `${coluna}.ilike.${palavra}`].join(',')
}

interface OpcoesBuscaAnuncios {
  colunas: string
  limite?: number
}

/**
 * Anúncios (promocoes) por termo. Primeiro a busca textual do Postgres com config 'simple' (sem radical,
 * reconhece marcas como «Airfryer»); sem resultado, cai para palavra inteira com ilike, E entre palavras.
 */
export async function buscarAnunciosPorTermo<Linha>(
  supabase: SupabaseClient,
  termo: string,
  { colunas, limite = 500 }: OpcoesBuscaAnuncios,
): Promise<{ data: Linha[] | null; error: PostgrestError | null }> {
  const base = () => supabase.from('promocoes').select(colunas)

  const textual = await base()
    .textSearch('produto', termo, { type: 'websearch', config: 'simple' })
    .order('data_criacao', { ascending: false })
    .limit(limite)
  if (textual.error) return { data: null, error: textual.error }
  if (textual.data && textual.data.length > 0) return { data: textual.data as unknown as Linha[], error: null }

  const palavras = palavrasDaBusca(termo)
  if (palavras.length === 0) return { data: [], error: null }
  let consulta = base()
  for (const p of palavras) consulta = consulta.or(clausulaPalavraInteira(p))
  const reserva = await consulta.order('data_criacao', { ascending: false }).limit(limite)
  return { data: reserva.data as unknown as Linha[] | null, error: reserva.error }
}
