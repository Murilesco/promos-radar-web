import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'

const LIMITE_PADRAO = 500

type OpcoesBusca = {
  colunas: string
  limite?: number
  semProduto?: boolean
}

type ResultadoBusca<Row> = { data: Row[] | null; error: PostgrestError | null }

// Busca anúncios em "promocoes" por termo. Tenta full-text search com config
// 'simple' primeiro (sem stemming, então reconhece marcas/termos estrangeiros
// como "Airfryer" — o config 'portuguese' falhava nesses casos). Se não achar
// nada, cai pro fallback por palavra com ILIKE respeitando limite de palavra
// (início, fim, meio ou igualdade exata) — AND entre palavras, OR entre as
// 4 posições de cada palavra.
export async function buscarAnunciosPorTermo<Row = any>(
  supabase: SupabaseClient,
  termo: string,
  { colunas, limite = LIMITE_PADRAO, semProduto = false }: OpcoesBusca
): Promise<ResultadoBusca<Row>> {
  const montarQueryBase = () => {
    const query = supabase.from('promocoes').select(colunas)
    return semProduto ? query.is('id_catalogo', null) : query
  }

  const { data: dataSimple, error } = await montarQueryBase()
    .textSearch('produto', termo, { type: 'websearch', config: 'simple' })
    .order('data_criacao', { ascending: false })
    .limit(limite)

  if (error) {
    return { data: null, error }
  }

  if (dataSimple && dataSimple.length > 0) {
    return { data: dataSimple as unknown as Row[], error: null }
  }

  let queryFallback = montarQueryBase()
  const palavras = termo.trim().split(/\s+/).filter(Boolean)

  for (const palavra of palavras) {
    queryFallback = queryFallback.or(
      [
        `produto.ilike.% ${palavra} %`,
        `produto.ilike.${palavra} %`,
        `produto.ilike.% ${palavra}`,
        `produto.eq.${palavra}`,
      ].join(',')
    )
  }

  const { data: dataFallback, error: erroFallback } = await queryFallback
    .order('data_criacao', { ascending: false })
    .limit(limite)

  return { data: dataFallback as unknown as Row[] | null, error: erroFallback }
}
