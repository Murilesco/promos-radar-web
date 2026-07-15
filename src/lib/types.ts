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
  variante: string | null
  data_criacao: string | null
  grupo: string | null
  notificado: boolean
  // Joins opcionais (Supabase retorna objetos aninhados)
  lojas?: { nome: string } | null
  categorias?: { nome: string } | null
  subcategorias?: { nome: string } | null
  marcas?: { nome: string } | null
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

// Espelha catalogo_produtos do SQLite local (banco/promos.db) — não existe
// no Supabase. id = null significa produto ainda não salvo (criado na hora
// pelo fluxo de "novo alerta com curadoria").
export type ProdutoCatalogo = {
  id: number | null
  nome_canonico: string
  categoria: string
  subcategoria: string
  marca: string
  linha: string
  variante: string
}
