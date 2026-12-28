-- 0020 — ficha do produto vinda do catálogo do Mercado Livre (fotos, nome oficial, marca, modelo, ficha técnica,
-- descrição), para a página do produto parecer a de uma loja (P-38, 28/12/2026).
-- Guardada aqui para não consultar o Mercado Livre a cada visita: a API limita pedidos (429) e a cota é a mesma
-- do robô de fotos. Uma linha por busca/produto aberto no site; fotos só como endereço (nada de imagem no banco).
-- Só o servidor do site (chave de serviço) lê e grava: RLS ligada e nenhuma política para anon/authenticated.

CREATE TABLE IF NOT EXISTS public.referencias_ml (
  chave         text PRIMARY KEY,               -- texto buscado, normalizado (minúsculo, sem acento)
  achou         boolean     NOT NULL DEFAULT false,
  ml_produto_id text,
  nome          text,
  marca         text,
  modelo        text,
  fotos         text[]      NOT NULL DEFAULT '{}',
  ficha         jsonb       NOT NULL DEFAULT '[]'::jsonb,  -- [{"nome": "Potência", "valor": "756 W"}, …]
  descricao     text,
  link_ml       text,
  preco_ml      numeric,
  buscado_em    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.referencias_ml ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.referencias_ml FROM anon, authenticated;
