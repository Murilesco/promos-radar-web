-- 0014 — busca mais rápida e atualização do vocabulário separada.
-- Depois da 0013 em produção (22/12/2026):
--   · refresh_catalogo_view() passou a atualizar também busca_vocabulario e estourou o limite de 8 s das
--     chamadas pela API (papel authenticator) → volta a atualizar só a vista; o vocabulário ganha a sua própria
--     função, refresh_busca_vocabulario(), chamada pelo pipeline uma vez por noite;
--   · buscar_produtos comparava os 32 mil produtos com cada palavra (0,5 a 3,4 s) → agora escolhe antes os
--     candidatos pela palavra mais longa da busca, com índice de trigramas, e só neles calcula a nota.
-- Mesmas regras e resultados da 0013 (régua: scripts/avaliar-busca.mjs). Idempotente.

DO $migracao$
BEGIN
  IF to_regclass('public.busca_vocabulario') IS NULL THEN
    RAISE NOTICE '0014: sem a vista do catálogo/vocabulário (banco de teste); nada a fazer';
    RETURN;
  END IF;

  EXECUTE $sql$
    CREATE OR REPLACE FUNCTION public.refresh_catalogo_view()
    RETURNS void
    LANGUAGE sql
    SECURITY DEFINER
    SET search_path = public
    AS $$
      REFRESH MATERIALIZED VIEW CONCURRENTLY public.catalogo_com_ofertas;
    $$
  $sql$;

  EXECUTE $sql$
    CREATE OR REPLACE FUNCTION public.refresh_busca_vocabulario()
    RETURNS void
    LANGUAGE sql
    SECURITY DEFINER
    SET search_path = public
    AS $$
      REFRESH MATERIALIZED VIEW CONCURRENTLY public.busca_vocabulario;
    $$
  $sql$;
  EXECUTE 'REVOKE ALL ON FUNCTION public.refresh_busca_vocabulario() FROM public, anon, authenticated';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.refresh_busca_vocabulario() TO service_role';

  -- Candidatos: «busca» contém o radical, ou o texto sem espaços contém a palavra (airfryer ↔ air fryer)
  EXECUTE 'CREATE INDEX IF NOT EXISTS idx_cco_busca_trgm ON public.catalogo_com_ofertas USING gin (busca gin_trgm_ops)';
  EXECUTE $sql$CREATE INDEX IF NOT EXISTS idx_cco_busca_colada_trgm ON public.catalogo_com_ofertas
                 USING gin ((replace(busca, ' ', '')) gin_trgm_ops)$sql$;

  EXECUTE $sql$
    CREATE OR REPLACE FUNCTION public.buscar_produtos(p_busca text, p_ordem text, p_offset int, p_limite int)
    RETURNS TABLE (
      id bigint, nome_canonico text, categoria text, marca text, variante text, ml_thumbnail text,
      num_ofertas int, melhor_preco numeric, ultima_oferta timestamptz
    )
    LANGUAGE sql
    STABLE
    SET search_path = public
    AS $$
      WITH palavras AS (
        SELECT * FROM public.palavras_da_busca(p_busca)
      ),
      alternativas AS (
        SELECT p.ord, a.alt,
          CASE WHEN length(a.alt) > 4 THEN regexp_replace(a.alt, '(es|s)$', '') ELSE a.alt END AS radical
        FROM palavras p
        CROSS JOIN LATERAL (
          SELECT p.palavra AS alt
          UNION
          SELECT p.extra WHERE p.extra IS NOT NULL
          UNION
          SELECT s2.termo FROM public.busca_sinonimos s1
          JOIN public.busca_sinonimos s2 ON s2.grupo = s1.grupo
          WHERE s1.termo = p.palavra OR s1.termo = p.extra
        ) a
      ),
      n_palavras AS (SELECT count(*) AS n FROM palavras),
      -- a palavra mais longa é a que mais filtra; todo produto que casa com ela contém um destes trechos
      seletiva AS (
        SELECT ord FROM palavras ORDER BY length(palavra) DESC, ord LIMIT 1
      ),
      candidatos AS (
        SELECT c.id FROM public.catalogo_com_ofertas c
        JOIN alternativas x ON x.ord = (SELECT ord FROM seletiva)
        WHERE c.busca LIKE '%' || x.radical || '%'
        UNION
        SELECT c.id FROM public.catalogo_com_ofertas c
        JOIN alternativas x ON x.ord = (SELECT ord FROM seletiva)
        WHERE length(x.alt) >= 5 AND replace(c.busca, ' ', '') LIKE '%' || x.alt || '%'
      ),
      notas AS (
        SELECT c.id, x.ord, max(
          CASE WHEN c.busca ~ ('\m' || x.alt || '\M') THEN 3
               WHEN x.alt ~ '^[0-9]$' THEN NULL
               WHEN c.busca ~ ('\m' || x.radical) THEN 2
               WHEN length(x.alt) >= 5 AND replace(c.busca, ' ', '') LIKE '%' || x.alt || '%' THEN 1
          END) AS nota
        FROM candidatos k
        JOIN public.catalogo_com_ofertas c ON c.id = k.id
        CROSS JOIN alternativas x
        WHERE c.num_ofertas > 0
        GROUP BY c.id, x.ord
      ),
      achados AS (
        SELECT n.id, sum(n.nota) AS nota
        FROM notas n
        GROUP BY n.id
        HAVING count(n.nota) = (SELECT n FROM n_palavras)
      )
      SELECT c.id, c.nome_canonico, c.categoria, c.marca, c.variante, c.ml_thumbnail,
             c.num_ofertas, c.melhor_preco, c.ultima_oferta
      FROM achados a
      JOIN public.catalogo_com_ofertas c ON c.id = a.id
      CROSS JOIN LATERAL (
        SELECT a.nota
          + CASE WHEN c.busca ~ ('^' || (SELECT palavra FROM palavras ORDER BY ord LIMIT 1)) THEN 2 ELSE 0 END
          - CASE WHEN c.nome_canonico !~ '\s' THEN 2 ELSE 0 END AS final
      ) r
      WHERE (p_ordem <> 'menor_preco' OR c.melhor_preco > 0)
        AND (SELECT n FROM n_palavras) > 0
      ORDER BY
        CASE WHEN p_ordem = 'relevancia' THEN r.final END DESC NULLS LAST,
        CASE WHEN p_ordem = 'menor_preco' THEN c.melhor_preco END ASC NULLS LAST,
        CASE WHEN p_ordem = 'mais_ofertas' OR p_ordem = 'relevancia' THEN c.num_ofertas END DESC NULLS LAST,
        CASE WHEN p_ordem = 'recente' THEN c.ultima_oferta END DESC NULLS LAST,
        c.id
      OFFSET greatest(0, least(p_offset, 10000))
      LIMIT greatest(1, least(p_limite, 100))
    $$
  $sql$;

  EXECUTE 'REVOKE ALL ON FUNCTION public.buscar_produtos(text, text, int, int) FROM public, anon';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.buscar_produtos(text, text, int, int) TO authenticated, service_role';
END
$migracao$;
