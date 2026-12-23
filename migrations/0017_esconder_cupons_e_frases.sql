-- 0017 — esconder da lista e da busca os «produtos» que não são produto: cupons e frases dos canais.
-- O pipeline cria item de catálogo com o título do post («PRA NÃO FICAR NA MÃO NA ESTRADA», «__ MIGAAAA, PODE
-- COLOCAR NO CARRINHO__», «CUPOM SHOPEE»). Nada é apagado: a regra é aplicada na hora de listar/buscar, então
-- vale também para os que o pipeline criar daqui em diante. As ofertas continuam no histórico pelo texto (0016).
-- Regra (produto_oculto):
--   · cupom no nome ou categoria de cupom/bug/ofertas genéricas;
--   · nome começando com «_» (post com «__ frase __»);
--   · CAIXA ALTA sem marca E (sem nenhum número OU com palavra de frase: pra, olha, chega, toma…).
--     «GALAX RTX 5070» (CAIXA ALTA, sem marca, com modelo) continua; «DE 200 VENDAS NAS ÚLTIMAS HORAS» sai.
-- Em 23/12/2026: 155 itens com oferta escondidos. Idempotente.

CREATE OR REPLACE FUNCTION public.produto_oculto(p_nome text, p_marca text, p_categoria text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT coalesce(
       p_nome ~* '\mcupo(m|ns)\M'
    OR p_categoria IN ('Cupons e Descontos', 'Bug', 'Ofertas')
    OR p_nome ~ '^\s*_'
    OR (p_nome ~ '[A-ZÀ-Ú]' AND p_nome = upper(p_nome) AND coalesce(trim(p_marca), '') = ''
        AND (p_nome !~ '[0-9]'
             OR public.normalizar_busca(p_nome) ~ '\m(pra|olha|chega|toma|manda|aproveita|vendas|ta|garanta|corre|bora|vem|hoje|voce|sua|seu|quem)\M')),
    false)
$$;

DO $migracao$
BEGIN
  IF to_regclass('public.catalogo_com_ofertas') IS NULL THEN
    RAISE NOTICE '0017: sem a vista do catálogo (banco de teste); nada a fazer';
    RETURN;
  END IF;

  -- coluna calculada para o PostgREST: GET catalogo_com_ofertas?oculto=is.false (lista sem busca do site)
  EXECUTE $sql$
    CREATE OR REPLACE FUNCTION public.oculto(c public.catalogo_com_ofertas)
    RETURNS boolean
    LANGUAGE sql
    IMMUTABLE
    AS $$ SELECT public.produto_oculto(c.nome_canonico, c.marca, c.categoria) $$
  $sql$;
  EXECUTE 'REVOKE ALL ON FUNCTION public.oculto(public.catalogo_com_ofertas) FROM public, anon';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.oculto(public.catalogo_com_ofertas) TO authenticated, service_role';

  -- buscar_produtos igual à 0014, mais o filtro produto_oculto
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
          AND NOT public.produto_oculto(c.nome_canonico, c.marca, c.categoria)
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
