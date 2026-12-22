-- 0012 — busca de produtos com relevância, sem acento e sem diferença de espaço.
-- Antes: ilike '%palavra%' em nome_canonico/marca e ordem só por data/preço/nº de ofertas
-- («ps5» trazia protetor FPS50, «tenis» ≠ «tênis», «airfryer» não achava «Air Fryer»).
-- Agora: a vista guarda o texto normalizado (coluna busca) e a função buscar_produtos filtra e pontua.
-- Idempotente; o migrate.mjs roda o arquivo inteiro numa transação. Recria a vista materializada com as
-- mesmas colunas de antes + busca (o site antigo continua lendo).

-- Sem acento, minúsculas, só letras/números separados por 1 espaço. translate em vez da extensão unaccent
-- (não instalada no projeto) e IMMUTABLE para poder ir em coluna de vista/índice.
CREATE OR REPLACE FUNCTION public.normalizar_busca(t text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT trim(regexp_replace(
    translate(lower(coalesce(t, '')), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn'),
    '[^a-z0-9]+', ' ', 'g'))
$$;

-- A vista e a busca dependem das tabelas do pipeline (catalogo_produtos, promocoes), que não existem no banco
-- de teste das travas (scripts/guard-rls.mjs): lá esta parte é pulada.
DO $migracao$
BEGIN
  IF to_regclass('public.catalogo_produtos') IS NULL OR to_regclass('public.promocoes') IS NULL THEN
    RAISE NOTICE '0012: sem as tabelas do pipeline; vista do catálogo e buscar_produtos não criadas';
    RETURN;
  END IF;

  EXECUTE 'DROP MATERIALIZED VIEW IF EXISTS public.catalogo_com_ofertas';
  EXECUTE $sql$
    CREATE MATERIALIZED VIEW public.catalogo_com_ofertas AS
    SELECT
      cp.id,
      cp.nome_canonico,
      cp.categoria,
      cp.marca,
      cp.variante,
      cp.ml_thumbnail,
      COUNT(p.id)::int AS num_ofertas,
      MIN(p.preco) FILTER (WHERE p.preco IS NOT NULL) AS melhor_preco,
      MAX(p.data_criacao) AS ultima_oferta,
      public.normalizar_busca(cp.nome_canonico || ' ' || coalesce(cp.marca, '')) AS busca
    FROM public.catalogo_produtos cp
    LEFT JOIN public.promocoes p ON p.id_catalogo = cp.id
    GROUP BY cp.id, cp.nome_canonico, cp.categoria, cp.marca, cp.variante, cp.ml_thumbnail
    WITH DATA
  $sql$;

  -- UNIQUE é obrigatório para o REFRESH CONCURRENTLY de refresh_catalogo_view()
  EXECUTE 'CREATE UNIQUE INDEX idx_cco_id ON public.catalogo_com_ofertas (id)';
  EXECUTE 'CREATE INDEX idx_cco_ultima_oferta ON public.catalogo_com_ofertas (ultima_oferta DESC NULLS LAST)';
  EXECUTE 'CREATE INDEX idx_cco_melhor_preco ON public.catalogo_com_ofertas (melhor_preco ASC NULLS LAST) WHERE melhor_preco IS NOT NULL';
  EXECUTE 'CREATE INDEX idx_cco_num_ofertas ON public.catalogo_com_ofertas (num_ofertas DESC)';
  -- usado pela busca antiga (ilike em nome_canonico) enquanto o site antigo estiver no ar
  EXECUTE 'CREATE INDEX idx_cco_nome_trgm ON public.catalogo_com_ofertas USING gin (nome_canonico gin_trgm_ops)';

  EXECUTE 'REVOKE ALL ON public.catalogo_com_ofertas FROM anon';
  EXECUTE 'GRANT SELECT ON public.catalogo_com_ofertas TO authenticated, service_role';

  -- Busca: toda palavra precisa aparecer no começo de uma palavra do nome/marca («ps5» não casa «fps50»),
  -- ou, com 5+ letras, em qualquer ponto do texto sem espaços («airfryer» casa «air fryer», «iphone15» casa
  -- «iphone 15»). Nota por palavra: inteira 3, começo 2, colada 1; +2 se o nome começa pela 1ª palavra;
  -- −2 para nome genérico de uma palavra só («Smartphone»). Ordem: p_ordem = 'relevancia' (nota, nº de
  -- ofertas), 'recente', 'menor_preco' ou 'mais_ofertas'; desempate fixo por id para a paginação não repetir.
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
        SELECT coalesce(array_agg(w), '{}') AS ws
        FROM (
          SELECT w FROM unnest(string_to_array(public.normalizar_busca(p_busca), ' ')) AS w
          WHERE length(w) >= 2 LIMIT 8
        ) x
      ),
      achados AS (
        SELECT c.*,
          (SELECT coalesce(sum(CASE WHEN c.busca ~ ('\m' || w || '\M') THEN 3
                                    WHEN c.busca ~ ('\m' || w) THEN 2 ELSE 1 END), 0) FROM unnest(pl.ws) w)
          + CASE WHEN cardinality(pl.ws) > 0 AND c.busca ~ ('^' || pl.ws[1]) THEN 2 ELSE 0 END
          - CASE WHEN c.nome_canonico !~ '\s' THEN 2 ELSE 0 END AS nota
        FROM public.catalogo_com_ofertas c, palavras pl
        WHERE c.num_ofertas > 0
          AND (SELECT coalesce(bool_and(c.busca ~ ('\m' || w)
                                        OR (length(w) >= 5 AND replace(c.busca, ' ', '') LIKE '%' || w || '%')), true)
               FROM unnest(pl.ws) w)
          AND (p_ordem <> 'menor_preco' OR c.melhor_preco > 0)
      )
      SELECT a.id, a.nome_canonico, a.categoria, a.marca, a.variante, a.ml_thumbnail,
             a.num_ofertas, a.melhor_preco, a.ultima_oferta
      FROM achados a
      ORDER BY
        CASE WHEN p_ordem = 'relevancia' THEN a.nota END DESC NULLS LAST,
        CASE WHEN p_ordem = 'menor_preco' THEN a.melhor_preco END ASC NULLS LAST,
        CASE WHEN p_ordem = 'mais_ofertas' OR p_ordem = 'relevancia' THEN a.num_ofertas END DESC NULLS LAST,
        CASE WHEN p_ordem = 'recente' THEN a.ultima_oferta END DESC NULLS LAST,
        a.id
      OFFSET greatest(0, least(p_offset, 10000))
      LIMIT greatest(1, least(p_limite, 100))
    $$
  $sql$;

  EXECUTE 'REVOKE ALL ON FUNCTION public.buscar_produtos(text, text, int, int) FROM public, anon';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.buscar_produtos(text, text, int, int) TO authenticated, service_role';
END
$migracao$;
