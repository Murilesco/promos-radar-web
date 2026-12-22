-- 0013 — busca: sinônimos, plural e erro de digitação (régua: scripts/avaliar-busca.mjs).
-- Antes (0012): «televisao» não achava «TV», «monitores» não achava «Monitor», «aifryer» voltava vazio e
-- «playstation 5» trazia o «PlayStation VR2» (o «5» era descartado por ter 1 letra).
-- Agora, para cada palavra digitada:
--   1. erro de digitação: palavra que não existe no catálogo vira a mais parecida que existe (busca_vocabulario,
--      distância de edição do fuzzystrmatch e trigramas do pg_trgm), ex.: «aifryer» → «airfryer», «iphnoe» → «iphone»;
--   2. sinônimos: a palavra vale também pelos equivalentes da tabela busca_sinonimos (tv = televisao = televisor);
--   3. plural: casa pelo começo da palavra sem o «s/es» final («monitores» → «monitor», «fones» → «fone»).
--   4. palavras como «de», «para», «com» são ignoradas.
-- Idempotente; o migrate.mjs roda o arquivo inteiro numa transação.

-- Sinônimos de uma palavra só, já normalizados (normalizar_busca). Mesmo grupo = equivalentes.
-- Só o site lê (pela chave de serviço, dentro de buscar_produtos): RLS ligada e nenhuma política.
CREATE TABLE IF NOT EXISTS public.busca_sinonimos (
  grupo int NOT NULL,
  termo text NOT NULL,
  PRIMARY KEY (grupo, termo)
);
ALTER TABLE public.busca_sinonimos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.busca_sinonimos FROM anon;
CREATE INDEX IF NOT EXISTS idx_busca_sinonimos_termo ON public.busca_sinonimos (termo);

INSERT INTO public.busca_sinonimos (grupo, termo) VALUES
  (1, 'tv'), (1, 'televisao'), (1, 'televisor'),
  (2, 'celular'), (2, 'smartphone'),
  (3, 'geladeira'), (3, 'refrigerador'),
  (4, 'notebook'), (4, 'laptop'),
  (5, 'fone'), (5, 'headphone'), (5, 'headset'), (5, 'earbuds'),
  (6, 'ps5'), (6, 'playstation5'),
  (7, 'ps4'), (7, 'playstation4'),
  (8, 'lavadora'), (8, 'lava'),
  (9, 'airfryer'), (9, 'fritadeira'),
  (10, 'relogio'), (10, 'smartwatch'),
  (11, 'caixa'), (11, 'speaker'),
  (12, 'bicicleta'), (12, 'bike'),
  (13, 'computador'), (13, 'pc'),
  (14, 'ssd'), (14, 'nvme'),
  (15, 'microondas'), (15, 'micro')
ON CONFLICT DO NOTHING;

DO $migracao$
BEGIN
  IF to_regclass('public.catalogo_com_ofertas') IS NULL THEN
    RAISE NOTICE '0013: sem a vista do catálogo (banco de teste); vocabulário e busca não alterados';
    RETURN;
  END IF;

  -- Palavras do catálogo com quantos produtos as usam: base da correção de digitação.
  EXECUTE 'DROP MATERIALIZED VIEW IF EXISTS public.busca_vocabulario';
  EXECUTE $sql$
    CREATE MATERIALIZED VIEW public.busca_vocabulario AS
    SELECT token, count(*)::int AS freq
    FROM public.catalogo_com_ofertas c, unnest(string_to_array(c.busca, ' ')) AS token
    WHERE c.num_ofertas > 0 AND length(token) >= 3
    GROUP BY token
    WITH DATA
  $sql$;
  EXECUTE 'CREATE UNIQUE INDEX idx_busca_vocabulario_token ON public.busca_vocabulario (token)';
  EXECUTE 'CREATE INDEX idx_busca_vocabulario_trgm ON public.busca_vocabulario USING gin (token gin_trgm_ops)';
  EXECUTE 'REVOKE ALL ON public.busca_vocabulario FROM anon';
  EXECUTE 'GRANT SELECT ON public.busca_vocabulario TO authenticated, service_role';

  -- O pipeline chama esta função a cada 2 h: agora atualiza também o vocabulário (que depende da vista).
  EXECUTE $sql$
    CREATE OR REPLACE FUNCTION public.refresh_catalogo_view()
    RETURNS void
    LANGUAGE sql
    SECURITY DEFINER
    SET search_path = public
    AS $$
      REFRESH MATERIALIZED VIEW CONCURRENTLY public.catalogo_com_ofertas;
      REFRESH MATERIALIZED VIEW CONCURRENTLY public.busca_vocabulario;
    $$
  $sql$;

  -- Palavras da busca, uma linha por palavra (ord = posição), com a correção de digitação:
  --   · palavra que não existe no catálogo (menos de 3 produtos) vira a mais próxima que existe: primeiro pela
  --     distância de edição (levenshtein: «iphnoe» → «iphone», «aifryer» → «airfryer»; até 1 troca em palavra de
  --     4-5 letras, até 2 em 6+), depois pela semelhança de trigramas (≥ 0,45);
  --   · palavra rara que existe (menos de 20 produtos) ganha como «extra» a forma 5× mais comum a 1 troca de
  --     distância («notbook», que o catálogo tem, também busca «notebook»).
  -- Palavra com número ou de até 3 letras fica como está («s25», «tv», «ps5»).
  EXECUTE 'CREATE EXTENSION IF NOT EXISTS fuzzystrmatch';
  EXECUTE $sql$
    CREATE OR REPLACE FUNCTION public.palavras_da_busca(p_busca text)
    RETURNS TABLE (ord int, palavra text, extra text, digitada text)
    LANGUAGE sql
    STABLE
    SET search_path = public, extensions
    AS $$
      WITH brutas AS (
        SELECT t.ord::int AS ord, t.w
        FROM unnest(string_to_array(public.normalizar_busca(p_busca), ' ')) WITH ORDINALITY AS t(w, ord)
        WHERE (length(t.w) >= 2 OR t.w ~ '^[0-9]$')
          -- «de», «para», «com»… não ajudam e excluíam produto cujo nome não os tem («placa de video»)
          AND t.w NOT IN ('de', 'da', 'do', 'das', 'dos', 'para', 'pra', 'com', 'sem', 'em', 'no', 'na', 'e', 'o', 'a')
        ORDER BY t.ord
        LIMIT 8
      ),
      com_freq AS (
        SELECT b.ord, b.w,
          (length(b.w) < 4 OR b.w ~ '[0-9]') AS fixa,
          coalesce((SELECT v.freq FROM public.busca_vocabulario v WHERE v.token = b.w), 0) AS freq
        FROM brutas b
      )
      SELECT f.ord,
        CASE WHEN f.fixa OR f.freq >= 3 THEN f.w
             ELSE coalesce(
               (SELECT v.token FROM public.busca_vocabulario v
                WHERE v.freq >= 3 AND left(v.token, 1) = left(f.w, 1) AND abs(length(v.token) - length(f.w)) <= 2
                  AND levenshtein(v.token, f.w) <= CASE WHEN length(f.w) >= 6 THEN 2 ELSE 1 END
                ORDER BY levenshtein(v.token, f.w), v.freq DESC
                LIMIT 1),
               (SELECT v.token FROM public.busca_vocabulario v
                WHERE v.token % f.w AND v.freq >= 3 AND similarity(v.token, f.w) >= 0.45
                ORDER BY similarity(v.token, f.w) DESC, v.freq DESC
                LIMIT 1),
               f.w)
        END,
        CASE WHEN NOT f.fixa AND f.freq BETWEEN 3 AND 19 THEN
          (SELECT v.token FROM public.busca_vocabulario v
           WHERE v.freq >= 5 * f.freq AND left(v.token, 1) = left(f.w, 1) AND abs(length(v.token) - length(f.w)) <= 1
             AND levenshtein(v.token, f.w) = 1
           ORDER BY v.freq DESC
           LIMIT 1)
        END,
        f.w
      FROM com_freq f
    $$
  $sql$;

  -- Busca (mesma assinatura e ordens da 0012). Cada palavra vale por ela e pelos sinônimos; casa se alguma
  -- alternativa aparece no começo de uma palavra do produto (sem o «s/es» do plural), ou, com 5+ letras, colada
  -- no texto sem espaços. Número de 1 dígito («playstation 5») precisa casar como palavra inteira.
  -- Nota por palavra = melhor alternativa: inteira 3, começo 2, colada 1; +2 se o nome começa pela 1ª palavra;
  -- −2 para nome genérico de uma palavra só.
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
      notas AS (
        SELECT c.id, x.ord, max(
          CASE WHEN c.busca ~ ('\m' || x.alt || '\M') THEN 3
               WHEN x.alt ~ '^[0-9]$' THEN NULL
               WHEN c.busca ~ ('\m' || x.radical) THEN 2
               WHEN length(x.alt) >= 5 AND replace(c.busca, ' ', '') LIKE '%' || x.alt || '%' THEN 1
          END) AS nota
        FROM public.catalogo_com_ofertas c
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

  EXECUTE 'REVOKE ALL ON FUNCTION public.palavras_da_busca(text) FROM public, anon';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.palavras_da_busca(text) TO authenticated, service_role';
  EXECUTE 'REVOKE ALL ON FUNCTION public.buscar_produtos(text, text, int, int) FROM public, anon';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.buscar_produtos(text, text, int, int) TO authenticated, service_role';
END
$migracao$;
