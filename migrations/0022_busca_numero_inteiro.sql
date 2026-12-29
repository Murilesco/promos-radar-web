-- 0022 — número buscado é o número inteiro: «dropset 4» não acha mais «Dropset Base (36 ao 43)».
-- Antes (29/12/2026): as duas buscas casavam número pelo começo — «4» achava «43», «40»; «50» achava «500».
-- Buscando «adidas dropset 4» o histórico e o alerta por e-mail traziam Dropset Base e Dropset Control (tamanhos
-- 40-43) misturados com o Dropset 4. Número pode vir colado em letras («256gb», «4k»), mas não em outro dígito.
-- 1) historico_por_texto (0016): o índice de texto continua achando pelo começo; cada número só de dígitos da busca
--    precisa aparecer inteiro no anúncio.
-- 2) buscar_produtos (0013/0014): a regra que já valia para número de 1 dígito vale para qualquer número.

CREATE OR REPLACE FUNCTION public.buscar_produtos(p_busca text, p_ordem text, p_offset integer, p_limite integer)
 RETURNS TABLE(id bigint, nome_canonico text, categoria text, marca text, variante text, ml_thumbnail text, num_ofertas integer, melhor_preco numeric, ultima_oferta timestamp with time zone)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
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
          CASE WHEN x.alt ~ '^[0-9]+$' THEN CASE WHEN c.busca ~ ('\m' || x.alt || '(?![0-9])') THEN 3 END
               WHEN c.busca ~ ('\m' || x.alt || '\M') THEN 3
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
    $function$;

CREATE OR REPLACE FUNCTION public.historico_por_texto(p_busca text, p_limite int DEFAULT 300)
RETURNS TABLE (id bigint, produto text, preco numeric, preco_de numeric, link text, data_criacao timestamptz, loja_nome text)
LANGUAGE sql
STABLE
AS $f$
  SELECT p.id, p.produto, p.preco, p.preco_de, p.link, p.data_criacao, l.nome
  FROM public.promocoes p
  LEFT JOIN public.lojas l ON l.id = p.loja_id
  WHERE to_tsvector('simple', public.normalizar_busca(p.produto)) @@ public.consulta_de_texto(p_busca)
    AND p.preco IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM regexp_split_to_table(public.normalizar_busca(p_busca), ' ') n
      WHERE n ~ '^[0-9]+$' AND public.normalizar_busca(p.produto) !~ ('\m' || n || '(?![0-9])'))
  ORDER BY p.data_criacao DESC
  LIMIT least(greatest(p_limite, 1), 500)
$f$;

NOTIFY pgrst, 'reload schema';
