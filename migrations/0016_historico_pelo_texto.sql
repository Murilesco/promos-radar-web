-- 0016 — histórico de preço pelo texto das ofertas (como o Buscapé), mesmo sem produto no catálogo.
-- Antes: o site só achava ofertas ligadas a um produto do catálogo, e só ~36% das 880 mil estão ligadas
-- (ex.: 86 ofertas de soundbar Samsung Q990 C/D/F/H, nenhuma ligada; buscar «q990h» não trazia nada, 22/12/2026).
-- Agora: índice de texto (full text search, dicionário 'simple') sobre o texto normalizado da oferta e a função
-- historico_por_texto, que exige TODAS as palavras buscadas no começo de uma palavra do anúncio:
-- «q990h» acha «HW-Q990H» e não acha «Q990D»/«Q990F»; «q990» acha todas.
--
-- Espaço: o índice ocupa ~48 MB (medido numa amostra de 10%). Para caber no limite do plano, sai idx_promo_loja
-- (14 MB, 0 usos desde sempre em pg_stat_user_indexes): ninguém filtra ofertas por loja_id.
-- O migrate.mjs roda o arquivo numa transação; criar o índice trava gravações em promocoes por ~1 min.

DO $migracao$
BEGIN
  IF to_regclass('public.promocoes') IS NULL OR to_regclass('public.lojas') IS NULL THEN
    RAISE NOTICE '0016: sem as tabelas do pipeline; historico_por_texto não criada';
    RETURN;
  END IF;

  EXECUTE 'SET LOCAL statement_timeout = ''10min''';
  EXECUTE $sql$
    CREATE INDEX IF NOT EXISTS idx_promo_produto_fts ON public.promocoes
      USING gin (to_tsvector('simple', public.normalizar_busca(produto)))
  $sql$;
  EXECUTE 'DROP INDEX IF EXISTS public.idx_promo_loja';

  -- palavras da busca → «a:* & b:*»; texto vazio → NULL (a função devolve nada)
  EXECUTE $sql$
    CREATE OR REPLACE FUNCTION public.consulta_de_texto(p_busca text)
    RETURNS tsquery
    LANGUAGE sql
    IMMUTABLE
    PARALLEL SAFE
    AS $f$
      SELECT CASE WHEN public.normalizar_busca(p_busca) = '' THEN NULL
        ELSE to_tsquery('simple', regexp_replace(public.normalizar_busca(p_busca), ' ', ':* & ', 'g') || ':*') END
    $f$
  $sql$;

  EXECUTE $sql$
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
      ORDER BY p.data_criacao DESC
      LIMIT least(greatest(p_limite, 1), 500)
    $f$
  $sql$;

  -- só o servidor do site (chave de serviço) chama; visitante anônimo não tem acesso direto (0011)
  EXECUTE 'REVOKE ALL ON FUNCTION public.historico_por_texto(text, int) FROM PUBLIC, anon, authenticated';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.historico_por_texto(text, int) TO service_role';
END
$migracao$;
