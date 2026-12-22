# Promos Radar (site) — instruções para a IA

> Como a equipe quer trabalhar (jeito, não regras técnicas): `soul.md`. Como usar a IA no dia a dia: `docs/guias/usar-com-a-ia.md`.

## 1. O projeto

- **Nome:** Promos Radar (identificador técnico: promos-radar; os dois vêm de `app.config.ts` e do `.env`).
- **Domínio:** site público que compara o preço de um produto entre várias lojas, mostra o histórico e avisa por e-mail quando aparece oferta. Os dados vêm do pipeline Python da pasta acima (o projeto promos-radar), que lê canais de promoção e grava no Supabase.
- **Quem decide produto:** Murilo (dono). Decisão de produto (o que fazer, para quem, prioridade) é dele; decisão técnica (como fazer) é da IA, registrada em ADR.
- **Papéis de usuário:** `admin` e `usuario` (tabela `papeis`). Quem faz curadoria recebe o módulo `curadoria` em `permissoes`.
- **Endereço de produção:** https://promos-radar-web.vercel.app (só aqui e em `scripts/publicar.mjs`).

## 2. Como responder

- Português do Brasil, claro, para quem não é da área; termo técnico entre parênteses na primeira vez.
- Fale como relatório curto: o que mudou, como provou, o que ficou sem prova. Sem enfeite.
- Discorde quando achar que o pedido é ruim (diga o motivo e a alternativa) antes de executar.

### Como trabalhar com o dono do produto

- Regras de conversa e de trabalho (perguntas em caixa P-NN com a recomendada primeiro, nunca a ferramenta AskUserQuestion, status «Esperando você / Esperando outros» no fim de toda resposta, produção só com o «sim» por operação, entregar até o fim): `docs/guias/jeito-de-trabalhar.md`. **Leia antes da primeira resposta da sessão.**
- Várias tarefas em paralelo: `docs/guias/varios-terminais.md`, com as ferramentas em `ferramentas/terminais/`.

## 3. Estrutura

```
app.config.ts          nome, slug, rotas públicas (edite aqui primeiro)
src/app/(publico)/     catálogo (/) e página de produto (/produto/[nome]) — sem login
src/app/(painel)/      alertas, curadoria, administração, chamados — com login
src/app/api/           produtos e thumbnail (públicas); curadoria e alertas (com login + permissão)
src/lib/promos/        domínio: tipos, busca segura, consultas, agrupamento, e-mail de alerta
src/lib/auth/          token conferido no app (JWKS do Supabase), exigirPermissao, rotas
src/components/promos/ telas do domínio (lista, card, gráfico, alertas, curadoria)
src/components/ds/ ui/ shared/   kit de componentes do modelo (procure aqui antes de criar)
migrations/            SQL numerado do modelo (usuários, papéis, permissões…); ver docs/debito-tecnico.md
scripts/               publicar, migrate, travas (guard-*), testes das travas
docs/                  guias, decisões (ADR), banco, diagnóstico
```

Pilha: Next.js 16 (App Router) + TypeScript estrito, Supabase na nuvem (Postgres + login), Vercel, React Query, Tailwind com tokens `--ds-*` (2 temas).

## 4. Princípios inegociáveis

1. **TypeScript estrito**; sem `any` solto.
2. **Servidor primeiro:** Server Component por padrão; Client Component só onde há interação.
3. **Dado remoto = React Query**, com chave na fábrica `src/lib/promos/chaves.ts` e invalidação cirúrgica.
4. **`log` (`src/lib/log.ts`), nunca `console.*`** em código do app.
5. **RLS obrigatória** em toda tabela NOVA, criada junto com a tabela. As tabelas do pipeline (promocoes, catalogo_produtos…) são escritas pelo Python com a chave de serviço; o site só escreve nelas por rota que chama `exigirPermissao` (`src/lib/auth/exigir-permissao.ts`).
6. **Rota nova usa o cliente com o token da pessoa.** Chave de serviço ignora a RLS: só com justificativa escrita no código e, se grava, depois de `exigirPermissao`.
7. **Texto digitado nunca entra cru num filtro do PostgREST** (`.or()`, `.ilike()`): passe por `palavrasDaBusca` (`src/lib/promos/busca.ts`).
8. **Link externo só por `linkSeguro`** (`src/lib/promos/formatar.ts`): só http(s).
9. **Reusar antes de criar:** procure em `ds/`, `shared/` e `ui/` antes de fazer componente novo.
10. **Segredo nunca no git.** `.env*` fora do repositório; só `.env.example`. Nem em log (CI incluído).
11. **Dia = fuso do negócio:** `hoje()`/`diaLocal()` de `src/lib/datas.ts`; nunca `toISOString().slice(0, 10)` (o lint barra).

## 5. Padrões de tela

- Estados completos: carregando (esqueleto), vazio (com próximo passo), erro (com como tentar de novo).
- Ação que muda dado: atualização otimista com volta atrás se falhar.
- Lista com mais de 50 itens: paginação no servidor.
- Toda cor vem de variável do tema (`--ds-*`); confira claro e escuro e o contraste.

## 6. Fluxo de trabalho

- **Spec primeiro, em proporção** (`soul.md`).
- **Branch → PR → main → publicação.** Nunca commit direto na `main`; publicar só com `npm run publicar` (`scripts/publicar.mjs`, guia em `docs/guias/publicar.md`).
- **Commits:** `tipo(escopo): resumo` em português; um assunto por commit.
- **Antes de commitar:** `npm run tsc:check`, `npm run lint`, `npm run test:unit`. Antes de enviar: `npm run guards`. PC fraco: um processo pesado por vez.
- **Migration:** nova e idempotente; nunca editar uma aplicada (para corrigir, crie `_redo`).

## 7. Travas e avisos

- **Trava** reprova (commit/push barrado). **Aviso** só aconselha. Trava nova exige **contraprova** (`scripts/testing/lib/contraprova.mjs`).
- A trava `scripts/guard-claude-md.mjs` confere que todo caminho citado neste arquivo existe.
- Domínio de loja em código precisa do marcador `vazamento-ok` na linha (ver `src/lib/promos/lojas.ts`).

## 8. Onde está o quê

- Diagnóstico de adoção e achados: `docs/diagnostico-2026-12-14.md`. Pendências: `docs/debito-tecnico.md`.
- Convenções por assunto: `docs/arquitetura/convencoes-por-dominio.md`. Decisões: `docs/decisoes/`.
- SQL da view do catálogo (feito no Supabase antes do versionamento): `docs/banco/catalogo_com_ofertas_materialized.sql`.
- Agentes especialistas: `.claude/agents/`. Skills: `/fechar`, `/investigar-erro`, `/pesquisar-antes`.
