import type { AnuncioAgrupado, GrupoAnuncios, ProdutoResumo } from './tipos'

export interface LinhaAnuncio {
  id: number
  produto: string | null
  preco: number | null
  data_criacao: string | null
  loja_id: number | null
  link: string | null
  id_catalogo: number | null
}

/**
 * Agrupa anúncios por produto do catálogo. Grupos com produto vêm primeiro, do anúncio mais recente para o
 * mais antigo; o grupo «sem produto» (vínculo vazio ou produto apagado) vem sempre por último, mesmo vazio.
 */
export function agruparAnuncios(
  anuncios: LinhaAnuncio[],
  produtos: Map<number, ProdutoResumo>,
  lojas: Map<number, string>,
): GrupoAnuncios[] {
  const porProduto = new Map<number, AnuncioAgrupado[]>()
  const semProduto: AnuncioAgrupado[] = []
  for (const a of anuncios) {
    const item: AnuncioAgrupado = {
      id: a.id, produto: a.produto, preco: a.preco, data_criacao: a.data_criacao, loja_id: a.loja_id, link: a.link,
      loja_nome: a.loja_id !== null ? lojas.get(a.loja_id) ?? null : null,
    }
    if (a.id_catalogo !== null && produtos.has(a.id_catalogo)) {
      const lista = porProduto.get(a.id_catalogo) ?? []
      lista.push(item)
      porProduto.set(a.id_catalogo, lista)
    } else {
      semProduto.push(item)
    }
  }
  const maisRecente = (l: AnuncioAgrupado[]) => l.reduce((m, a) => ((a.data_criacao ?? '') > m ? a.data_criacao ?? '' : m), '')
  const grupos: GrupoAnuncios[] = [...porProduto.entries()]
    .map(([id, lista]) => ({ produto: produtos.get(id)!, anuncios: lista }))
    .sort((a, b) => maisRecente(b.anuncios).localeCompare(maisRecente(a.anuncios)))
  grupos.push({ produto: null, anuncios: semProduto })
  return grupos
}
