# Diagnóstico do site — 14/12/2026

Feito na adoção do `modelo-app` (guia `docs/guias/adotar-em-projeto-existente.md`). Decisão do dono: adotar o processo **e** reescrever o que precisasse; ninguém usa o site hoje.

## Antes

- 28 commits, 13 de correção. Sem testes, sem CI, sem migrations (um `.sql` solto), Next 14.
- Publicação: `npx vercel --prod` direto da `main`, sem conferência. Projeto Vercel não ligado ao GitHub (bom: só publica quando alguém manda).
- Toda rota de servidor usava a chave de serviço (ignora RLS).

## Achados de segurança (todos corrigidos na reescrita)

| Gravidade | Achado | Correção |
|---|---|---|
| alta | `/api/catalogo/vincular`, `/desvincular`, `POST /api/catalogo` e `/api/admin/refresh-view` gravavam com a chave de serviço **sem login**: qualquer pessoa na internet alterava o catálogo. | Rotas novas em `/api/curadoria/*` com `exigirPermissao('curadoria', …)` (login + permissão conferida no banco). Prova: 401 sem login e com cabeçalho de identidade forjado. |
| alta | `/api/alertas/email` mandava e-mail pelo Gmail do dono para **qualquer destinatário**, com conteúdo vindo do pedido, sem login (relé de spam). | Exige login; destinatário é sempre o e-mail do token; conteúdo vem do banco; só para alerta criado nos últimos 10 min. |
| média | Busca montava filtro do PostgREST com o texto digitado (`.or('nome.ilike.%x%')`): vírgula/parêntese/ponto mudavam o filtro. | `palavrasDaBusca` limpa a sintaxe antes (teste com contraprova). |
| média | Links de oferta iam crus para `href` (aceitaria `javascript:`). | `linkSeguro`: só http(s). |
| média | O filtro de entrada (`middleware.ts`) não protegia nada; cada página conferia (ou não) o login. | `src/proxy.ts` do modelo: token conferido no app pela chave pública do Supabase (JWKS/ES256); páginas privadas vão ao `/login`, APIs privadas respondem 401. |
| baixa | Telas de «alertas» na verdade abriam a curadoria do catálogo para qualquer logado. | Alertas (da pessoa) e curadoria (módulo com permissão) separados. |

## Banco (leitura pela API, sem SQL)

Conferido com a chave pública (`anon`), só leitura:

| Tabela | anon lê? | Linhas |
|---|---|---|
| catalogo_produtos, catalogo_com_ofertas | sim | 31.979 |
| promocoes | erro 500 (tempo-limite) | 630.530 |
| alertas_usuarios | não (RLS ok) | 3 |
| marcas, categorias, subcategorias, lojas, palavras_chave, relatorio_diario | sim | pequenas |

**Sem prova ainda:** políticas, RLS por tabela, privilégios de escrita do `anon` (inclusive TRUNCATE) e as funções `reindexar_catalogo` / `backfill_id_catalogo` expostas na API. Precisa de acesso SQL (ver `docs/debito-tecnico.md`).

## Dados

O catálogo tem produtos-lixo com milhares de ofertas («Acesso»: 17.616, «Produto»: 6.092, «Mensagem de comissão»: 4.783) e preço mínimo de centavos. É problema do pipeline (classificação/matching). Registrado como débito.
