-- 0018 — esconder também os «produtos» de nome genérico ou de aviso do canal.
-- No topo de «Menor preço» aparecia «produto-não-identificado» (4.814 ofertas, R$ 0,01), além de «Produto», «Teste»,
-- «Loja», «Ofertas Mercado Livre», «Promoção Aliexpress», «Esgota rápido», «Produtos com 15% OFF»… (23/12/2026).
-- Como na 0017, nada é apagado: as ofertas seguem no histórico pelo texto (0016). Regra nova, além da 0017:
--   · nome que é só um rótulo genérico («produto», «produto não identificado», «teste», «dica», «loja»…);
--   · nome começando com oferta(s)/promoção(ões)/promo/link(s) («Oferta Exclusiva», «link-do-youtube»);
--     «Promopack Eudora…» continua (promo precisa ser palavra inteira);
--   · categoria de aviso do canal: N/A, Mensagem, Marketing, Promoções, Promoções e Ofertas, Informação, Oferta.
-- buscar_produtos e a coluna calculada oculto (0017) chamam esta função: trocá-la basta. Em 23/12/2026: +70 itens.

CREATE OR REPLACE FUNCTION public.produto_oculto(p_nome text, p_marca text, p_categoria text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT coalesce(
       p_nome ~* '\mcupo(m|ns)\M'
    OR p_categoria IN ('Cupons e Descontos', 'Bug', 'Ofertas',
                       'N/A', 'Mensagem', 'Marketing', 'Promoções', 'Promoções e Ofertas', 'Informação', 'Oferta')
    OR p_nome ~ '^\s*_'
    OR (p_nome ~ '[A-ZÀ-Ú]' AND p_nome = upper(p_nome) AND coalesce(trim(p_marca), '') = ''
        AND (p_nome !~ '[0-9]'
             OR public.normalizar_busca(p_nome) ~ '\m(pra|olha|chega|toma|manda|aproveita|vendas|ta|garanta|corre|bora|vem|hoje|voce|sua|seu|quem)\M'))
    OR public.normalizar_busca(p_nome) ~ '^(produto|produto nao identificado|produto desconhecido|produto generico|teste|teste qualidade|teste do prime|dica|loja|item|null|none|n a|sem nome)$'
    OR public.normalizar_busca(p_nome) ~ '^(ofertas?|promocao|promocoes|promo|links?)( |$)',
    false)
$$;
