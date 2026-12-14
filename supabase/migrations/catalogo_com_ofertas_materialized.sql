-- Migração: troca a VIEW catalogo_com_ofertas por MATERIALIZED VIEW com índices
-- Rodar no Supabase SQL Editor (uma vez)

-- 1. Remove a view existente
DROP VIEW IF EXISTS catalogo_com_ofertas;

-- 2. Cria materialized view com os mesmos campos
CREATE MATERIALIZED VIEW catalogo_com_ofertas AS
SELECT
  cp.id,
  cp.nome_canonico,
  cp.categoria,
  cp.marca,
  cp.variante,
  cp.ml_thumbnail,
  COUNT(p.id)::int AS num_ofertas,
  MIN(p.preco) FILTER (WHERE p.preco IS NOT NULL) AS melhor_preco,
  MAX(p.data_criacao) AS ultima_oferta
FROM catalogo_produtos cp
LEFT JOIN promocoes p ON p.id_catalogo = cp.id
GROUP BY cp.id, cp.nome_canonico, cp.categoria, cp.marca, cp.variante, cp.ml_thumbnail
WITH DATA;

-- 3. Índice UNIQUE obrigatório para REFRESH CONCURRENTLY
CREATE UNIQUE INDEX idx_cco_id ON catalogo_com_ofertas(id);

-- 4. Índices para as 3 ordens de busca da home
CREATE INDEX idx_cco_ultima_oferta ON catalogo_com_ofertas(ultima_oferta DESC NULLS LAST);
CREATE INDEX idx_cco_melhor_preco  ON catalogo_com_ofertas(melhor_preco ASC NULLS LAST)
  WHERE melhor_preco IS NOT NULL;
CREATE INDEX idx_cco_num_ofertas   ON catalogo_com_ofertas(num_ofertas DESC);

-- 5. Índice trigram para busca por nome_canonico (requer pg_trgm)
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX idx_cco_nome_trgm ON catalogo_com_ofertas
  USING gin(nome_canonico gin_trgm_ops);

-- 6. Índice no FK que o JOIN usa (se não existir) — torna o refresh muito mais rápido
CREATE INDEX IF NOT EXISTS idx_promocoes_id_catalogo ON promocoes(id_catalogo)
  WHERE id_catalogo IS NOT NULL;

-- 7. Função para refresh sem lock (usada pelo nightly script via RPC)
CREATE OR REPLACE FUNCTION public.refresh_catalogo_view()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
AS $$
  REFRESH MATERIALIZED VIEW CONCURRENTLY catalogo_com_ofertas;
$$;
