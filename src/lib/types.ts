// Tipos TypeScript espelhando as tabelas do Supabase

export type Loja = {
  id: number
  nome: string
  criado_em?: string
}

export type Categoria = {
  id: number
  nome: string
  criado_em?: string
}

export type Subcategoria = {
  id: number
  categoria_id: number
  nome: string
  criado_em?: string
}

export type Marca = {
  id: number
  nome: string
  criado_em?: string
}

export type Promocao = {
  id: number
  produto: string | null
  preco: number | null
  preco_de: number | null
  link: string | null
  loja_id: number | null
  categoria_id: number | null
  subcategoria_id: number | null
  marca_id: number | null
  id_catalogo?: number | null
  variante: string | null
  data_criacao: string | null
  grupo: string | null
  notificado: boolean
  // Joins opcionais (Supabase retorna objetos aninhados)
  lojas?: { nome: string } | null
  categorias?: { nome: string } | null
  subcategorias?: { nome: string } | null
  marcas?: { nome: string } | null
  // Preenchidos no cliente (página principal) a partir de catalogo_produtos,
  // usando id_catalogo — ver anexarDadosCatalogo em src/app/page.tsx
  nome_canonico?: string | null
  ml_thumbnail?: string | null
}

// Criada via SQL no Supabase:
//   CREATE TABLE alertas_usuarios (
//     id          BIGSERIAL PRIMARY KEY,
//     user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
//     termo       TEXT NOT NULL,
//     preco_limite NUMERIC(10,2),
//     ativo       BOOLEAN DEFAULT TRUE,
//     criado_em   TIMESTAMPTZ DEFAULT NOW()
//   );
export type AlertaUsuario = {
  id: number
  user_id: string
  termo: string
  preco_limite: number | null
  ativo: boolean
  criado_em: string
}

export type FiltrosBusca = {
  busca: string
  categoriaId: string
  lojaId: string
  ordem: 'recente' | 'menor_preco' | 'maior_desconto'
}

export type FiltrosProdutos = {
  busca: string
  ordem: 'recente' | 'menor_preco' | 'mais_ofertas'
}

export type ProdutoComOfertas = {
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

// Espelha catalogo_produtos no Supabase (migrado do SQLite local em 2026-07).
// id = null significa produto ainda não salvo (criado na hora pelo fluxo de
// curadoria de anúncios).
export type ProdutoCatalogo = {
  id: number | null
  nome_canonico: string
  categoria: string
  subcategoria: string
  marca: string
  linha: string
  variante: string
}

// Retornado por GET /api/anuncios/agrupados — mesma forma de Promocao, mas já
// com o nome da loja resolvido (a rota faz o join com "lojas" no servidor).
export type AnuncioAgrupado = {
  id: number
  produto: string | null
  preco: number | null
  data_criacao: string | null
  loja_id: number | null
  loja_nome: string | null
  link: string | null
}

// Versão resumida de ProdutoCatalogo usada só pra identificar o produto de
// um grupo (não precisa de subcategoria/linha/variante pra isso)
export type ProdutoResumo = {
  id: number
  nome_canonico: string
  categoria: string | null
  marca: string | null
}

export type GrupoAnuncios = {
  produto: ProdutoResumo | null
  anuncios: AnuncioAgrupado[]
}
