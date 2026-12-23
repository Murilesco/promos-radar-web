-- 0019 — liberar espaço: o banco chegou a 101% do plano grátis (0,503 de 0,5 GB na org, 23/12/2026).
-- · idx_promo_cat / idx_promo_subcat / idx_promo_marca (10 MB cada): só ~5,8 mil das 880 mil ofertas têm
--   categoria/subcategoria/marca; o resto é NULL e enchia o índice. Ninguém filtra ofertas por essas colunas no
--   Supabase (o pipeline usa no SQLite local). Ficam índices parciais só das linhas preenchidas (poucos kB), para
--   a checagem de chave estrangeira ao apagar uma categoria/marca não varrer a tabela inteira.
-- · idx_catalogo_nome (5,5 MB): repete catalogo_produtos_nome_canonico_key (único, mesma coluna).
-- Depois desta, VACUUM FULL em promocoes (fora de transação, rodado à mão) devolve as linhas mortas.

DO $migracao$
BEGIN
  IF to_regclass('public.promocoes') IS NULL THEN
    RAISE NOTICE '0019: sem as tabelas do pipeline; nada a fazer';
    RETURN;
  END IF;
  EXECUTE 'DROP INDEX IF EXISTS public.idx_promo_cat';
  EXECUTE 'DROP INDEX IF EXISTS public.idx_promo_subcat';
  EXECUTE 'DROP INDEX IF EXISTS public.idx_promo_marca';
  EXECUTE 'CREATE INDEX IF NOT EXISTS idx_promo_cat_preenchida ON public.promocoes (categoria_id) WHERE categoria_id IS NOT NULL';
  EXECUTE 'CREATE INDEX IF NOT EXISTS idx_promo_subcat_preenchida ON public.promocoes (subcategoria_id) WHERE subcategoria_id IS NOT NULL';
  EXECUTE 'CREATE INDEX IF NOT EXISTS idx_promo_marca_preenchida ON public.promocoes (marca_id) WHERE marca_id IS NOT NULL';
  IF to_regclass('public.catalogo_produtos_nome_canonico_key') IS NOT NULL THEN
    EXECUTE 'DROP INDEX IF EXISTS public.idx_catalogo_nome';
  END IF;
END
$migracao$;
