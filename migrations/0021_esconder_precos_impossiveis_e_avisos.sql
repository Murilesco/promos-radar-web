-- 0021 — preço impossível não vira «melhor preço» e mais avisos do canal saem da lista de produtos.
-- No topo de «Menor preço» (29/12/2026): «Mala Samsonite» por R$ 0,01 (preço comum R$ 440), «SSD M.2» por R$ 0,20,
-- «Cozinha Completa Bartira» por R$ 1,00, fraldas pelo preço da unidade… uma única oferta lida errado bastava.
-- E «produtos» que são aviso: «Frete Netshoes», «bónus do Clube Livelo», «Produtos Nike», «Loja Oficial», «Aviso de
-- Menor Preço», «Até 80% OFF», «Moeda Digital», «Reunião de Vendas»…
-- Nada é apagado: as ofertas continuam no banco e no histórico pelo texto (0016).
--
-- 1) melhor_preco da vista ignora a oferta abaixo de R$ 5 ou abaixo de 1/4 do preço comum (mediana) do produto.
--    Abaixo de R$ 5 há ~6.900 das 880 mil ofertas, quase todas leitura errada (cupom, frete, preço por unidade).
--    Produto sem nenhuma oferta confiável fica sem melhor_preco (some só da ordem «Menor preço»).
--    A regra igual vale na página do produto (precoConfiavel em historico.ts).
-- 2) produto_oculto (0017/0018) ganha: categorias de serviço/finanças/fidelidade/conteúdo/aviso do canal; nomes de
--    aviso («celular», «prime», «voltou», «parcelamento»…); nomes começando com produto(s)/frete/cashback/bônus/
--    pontos/itens/vendido/aviso/desconto/exclusivo…; «Até 80% OFF», «10% OFF em…»; «… Loja Oficial».
--    «ASICS NOVABLAST 6 COM 28 OFF» continua (produto com desconto no nome). Em 29/12/2026: ~530 itens.
--
-- A vista é recriada (DROP … CASCADE leva junto busca_vocabulario e a coluna calculada oculto, recriadas aqui com as
-- mesmas colunas, índices e permissões). buscar_produtos (LANGUAGE sql) só lê a vista e não precisa mudar.

CREATE OR REPLACE FUNCTION public.produto_oculto(p_nome text, p_marca text, p_categoria text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT coalesce(
       p_nome ~* '\mcupo(m|ns)\M'
    OR p_categoria IN ('Cupons e Descontos', 'Bug', 'Ofertas',
                       'N/A', 'Mensagem', 'Marketing', 'Promoções', 'Promoções e Ofertas', 'Informação', 'Oferta',
                       'Serviço', 'serviços', 'Serviços Financeiros', 'Serviços Finais', 'Ferramentas e Serviços',
                       'Finanças', 'Financeiro', 'financeiros', 'Pagamentos',
                       'Conteúdo', 'Conteúdo Financeiro', 'Conteúdo Digital',
                       'cartãos de fidelidade', 'cartões de fidelidade', 'Programas de Fidelidade', 'fidelidade',
                       'compras', 'compras ao vivo', 'lojas', 'Lojas Varejistas', 'produtos online',
                       'Promoção', 'promocao', 'Promocao', 'Promo', 'Aviso')
    OR p_nome ~ '^\s*_'
    OR (p_nome ~ '[A-ZÀ-Ú]' AND p_nome = upper(p_nome) AND coalesce(trim(p_marca), '') = ''
        AND (p_nome !~ '[0-9]'
             OR public.normalizar_busca(p_nome) ~ '\m(pra|olha|chega|toma|manda|aproveita|vendas|ta|garanta|corre|bora|vem|hoje|voce|sua|seu|quem)\M'))
    OR public.normalizar_busca(p_nome) ~ '^(produto|produto nao identificado|produto desconhecido|produto generico|teste|teste qualidade|teste do prime|dica|loja|item|null|none|n a|sem nome)$'
    OR public.normalizar_busca(p_nome) ~ '^(ofertas?|promocao|promocoes|promo|links?)( |$)'
    OR public.normalizar_busca(p_nome) ~ '^(celular|prime|amazon|mercado livre|aplicativo|opcao|parcelamento|voltou|voltou em estoque|cashback|super cashback|loja oficial|moeda digital|codigo promocional|codigo valido|kit queridinho|menor preco registros|cartao de credito)$'
    OR public.normalizar_busca(p_nome) ~ '^(produtos?|frete|cashback|bonus|bonos|pontos|transfira|transferencia de pontos?|compra de (pontos|milhas)|exclusivo|preco (exclusivo|app|valido)|desconto|valores para|itens|vendido|aviso|ganhe|opcao|compre|black (week|friday)|voucher|alerta de|assinatura (amazon|clube))( |$)'
    OR public.normalizar_busca(p_nome) ~ '(^|\mate )[0-9]{1,2} off\M'
    OR public.normalizar_busca(p_nome) ~ '\m[0-9]{1,2} off (em|no|nos|na|nas|limitado)\M'
    OR public.normalizar_busca(p_nome) ~ ' loja oficial$',
    false)
$$;

DO $migracao$
BEGIN
  IF to_regclass('public.catalogo_produtos') IS NULL OR to_regclass('public.promocoes') IS NULL THEN
    RAISE NOTICE '0021: sem as tabelas do pipeline; vista do catálogo não recriada';
    RETURN;
  END IF;

  EXECUTE 'DROP MATERIALIZED VIEW IF EXISTS public.catalogo_com_ofertas CASCADE';
  EXECUTE $sql$
    CREATE MATERIALIZED VIEW public.catalogo_com_ofertas AS
    WITH mediana AS (
      SELECT id_catalogo, percentile_cont(0.5) WITHIN GROUP (ORDER BY preco) AS preco_comum
      FROM public.promocoes
      WHERE preco > 0 AND id_catalogo IS NOT NULL
      GROUP BY id_catalogo
    )
    SELECT
      cp.id,
      cp.nome_canonico,
      cp.categoria,
      cp.marca,
      cp.variante,
      cp.ml_thumbnail,
      COUNT(p.id)::int AS num_ofertas,
      MIN(p.preco) FILTER (WHERE p.preco >= greatest(5, 0.25 * m.preco_comum)) AS melhor_preco,
      MAX(p.data_criacao) AS ultima_oferta,
      public.normalizar_busca(cp.nome_canonico || ' ' || coalesce(cp.marca, '')) AS busca
    FROM public.catalogo_produtos cp
    LEFT JOIN public.promocoes p ON p.id_catalogo = cp.id
    LEFT JOIN mediana m ON m.id_catalogo = cp.id
    GROUP BY cp.id, cp.nome_canonico, cp.categoria, cp.marca, cp.variante, cp.ml_thumbnail
    WITH DATA
  $sql$;

  -- UNIQUE é obrigatório para o REFRESH CONCURRENTLY de refresh_catalogo_view()
  EXECUTE 'CREATE UNIQUE INDEX idx_cco_id ON public.catalogo_com_ofertas (id)';
  EXECUTE 'CREATE INDEX idx_cco_ultima_oferta ON public.catalogo_com_ofertas (ultima_oferta DESC NULLS LAST)';
  EXECUTE 'CREATE INDEX idx_cco_melhor_preco ON public.catalogo_com_ofertas (melhor_preco ASC NULLS LAST) WHERE melhor_preco IS NOT NULL';
  EXECUTE 'CREATE INDEX idx_cco_num_ofertas ON public.catalogo_com_ofertas (num_ofertas DESC)';
  EXECUTE 'CREATE INDEX idx_cco_nome_trgm ON public.catalogo_com_ofertas USING gin (nome_canonico gin_trgm_ops)';
  EXECUTE 'CREATE INDEX idx_cco_busca_trgm ON public.catalogo_com_ofertas USING gin (busca gin_trgm_ops)';
  EXECUTE $sql$CREATE INDEX idx_cco_busca_colada_trgm ON public.catalogo_com_ofertas
                 USING gin ((replace(busca, ' ', '')) gin_trgm_ops)$sql$;
  EXECUTE 'REVOKE ALL ON public.catalogo_com_ofertas FROM anon';
  EXECUTE 'GRANT SELECT ON public.catalogo_com_ofertas TO authenticated, service_role';

  -- coluna calculada «oculto» do PostgREST (0017)
  EXECUTE $sql$
    CREATE OR REPLACE FUNCTION public.oculto(c public.catalogo_com_ofertas)
    RETURNS boolean
    LANGUAGE sql
    IMMUTABLE
    AS $$ SELECT public.produto_oculto(c.nome_canonico, c.marca, c.categoria) $$
  $sql$;
  EXECUTE 'REVOKE ALL ON FUNCTION public.oculto(public.catalogo_com_ofertas) FROM public, anon';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.oculto(public.catalogo_com_ofertas) TO authenticated, service_role';

  -- vocabulário da correção de digitação (0013), igual ao de antes
  EXECUTE $sql$
    CREATE MATERIALIZED VIEW public.busca_vocabulario AS
    SELECT token.token, count(*)::integer AS freq
    FROM public.catalogo_com_ofertas c,
         LATERAL unnest(string_to_array(c.busca, ' ')) token(token)
    WHERE c.num_ofertas > 0 AND length(token.token) >= 3
    GROUP BY token.token
    WITH DATA
  $sql$;
  EXECUTE 'CREATE UNIQUE INDEX idx_busca_vocabulario_token ON public.busca_vocabulario (token)';
  EXECUTE 'CREATE INDEX idx_busca_vocabulario_trgm ON public.busca_vocabulario USING gin (token gin_trgm_ops)';
  EXECUTE 'REVOKE ALL ON public.busca_vocabulario FROM anon';
  EXECUTE 'GRANT SELECT ON public.busca_vocabulario TO authenticated, service_role';
END
$migracao$;

NOTIFY pgrst, 'reload schema';
