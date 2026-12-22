/**
 * Tipos do domínio de promoções, espelhando as tabelas do Supabase que o pipeline Python alimenta
 * (promocoes, catalogo_produtos, lojas, alertas_usuarios) e a view materializada catalogo_com_ofertas.
 */

/** Linha da view materializada catalogo_com_ofertas: um produto do catálogo com o resumo das ofertas. */
export interface ProdutoComOfertas {
  id: number
  nome_canonico: string
  categoria: string | null
  marca: string | null
  variante: string | null
  ml_thumbnail: string | null
  num_ofertas: number
  melhor_preco: number | null
  ultima_oferta: string | null
}

/** relevancia só vale com texto buscado; sem busca, o site usa recente. */
export type OrdemProdutos = 'relevancia' | 'recente' | 'menor_preco' | 'mais_ofertas'

/** Produto do catálogo (catalogo_produtos). id = null: ainda não gravado (formulário de produto novo). */
export interface ProdutoCatalogo {
  id: number | null
  nome_canonico: string
  categoria: string
  subcategoria: string
  marca: string
  linha: string
  variante: string
}

/** Oferta (linha de promocoes) com o nome da loja. */
export interface Oferta {
  id: number
  produto: string | null
  preco: number | null
  preco_de: number | null
  link: string | null
  data_criacao: string | null
  loja_nome: string | null
}

/** Anúncio na tela de curadoria. */
export interface AnuncioAgrupado {
  id: number
  produto: string | null
  preco: number | null
  data_criacao: string | null
  loja_id: number | null
  loja_nome: string | null
  link: string | null
}

export interface ProdutoResumo {
  id: number
  nome_canonico: string
  categoria: string | null
  marca: string | null
}

/** Grupo da curadoria: anúncios de um produto do catálogo (ou sem produto, quando produto = null). */
export interface GrupoAnuncios {
  produto: ProdutoResumo | null
  anuncios: AnuncioAgrupado[]
}

/** alertas_usuarios: cada pessoa vê e mexe só nos próprios (RLS por user_id). */
export interface AlertaUsuario {
  id: number
  user_id: string
  termo: string
  preco_limite: number | null
  ativo: boolean
  criado_em: string
}
