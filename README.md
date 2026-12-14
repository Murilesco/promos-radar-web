# Promos Radar — site

Compara o preço de um produto entre várias lojas, mostra o histórico e avisa por e-mail quando aparece oferta.
Os dados vêm do pipeline Python da pasta acima (`..`), que grava no Supabase.

- Produção: https://promos-radar-web.vercel.app (publicar só com `npm run publicar`, guia em `docs/guias/publicar.md`).
- Feito a partir do [modelo-app](https://github.com/Murilesco/modelo-app); instruções para a IA em `CLAUDE.md`.
- Diagnóstico da adoção: `docs/diagnostico-2026-12-14.md`. Pendências: `docs/debito-tecnico.md`.

## Rodar

1. Node 24 e `npm ci` (liga os ganchos do git).
2. Copie `.env.example` para `.env.local` e preencha (Supabase e Gmail).
3. `npm run dev` e abra http://localhost:3000.

## Comandos

| Comando | Para quê |
|---|---|
| `npm run dev` / `build` / `start` | desenvolver, compilar, rodar compilado |
| `npm run tsc:check` · `lint` · `test:unit` | tipos, estilo, testes (1 processo; máquina fraca) |
| `npm run test:migrations` | prova as migrations e a RLS num Postgres em WebAssembly (sem Docker) |
| `npm run test:proxy` | prova o filtro de entrada com o app real (precisa de `npm run build`) |
| `npm run guards` / `test:guards` | travas / contraprovas das travas |
| `npm run migrate` · `schema:update` | aplicar migrations (precisa de `DATABASE_URL`) · atualizar `docs/banco/schema.sql` |
| `npm run test:e2e` | cenários HTTP contra um app no ar (`BASE_URL`); os que precisam do login real são pulados sem variáveis |
| `npm run lint:base` | lint que só reprova erro **novo** (projeto adotado com erros antigos; `-- --gravar` regrava a base) |
| `npm run publicar` (`-- --ensaio`) | conferir e publicar na Vercel |
| `npm run test:visual` | foto de cada página × 2 temas × 2 telas (precisa do Playwright, ver o próprio arquivo) |

## Trava anti-vazamento

`scripts/guard-vazamento.mjs` roda no `pre-commit` (arquivos) e no `pre-push` (tudo + histórico) e no gancho do Claude antes de `git push`.
Ela procura termos proibidos (nomes, domínios, e-mails de outros projetos). A lista de termos fica **fora** do repositório; o repositório guarda
só resumos sha256 (`scripts/vazamento/`). Para usar a sua lista: `git config --local guard.proibidas <arquivo.txt>`.
Antes de compartilhar o repositório com terceiros: `node scripts/guard-vazamento.mjs --tudo --historico --binarios`.

## Mapa

```
src/app/            páginas: (publico) catálogo e produto · (auth) login · (painel) alertas, curadoria, administração · api/
src/components/     promos/ (telas do domínio) · ui/ (kit) · ds/ · shared/ · layout/
src/lib/            promos/ (domínio), auth, supabase, log, datas, menu (nav-config.ts)
migrations/         banco, em ordem (0001…); nunca edite uma já aplicada
scripts/            publicar, migrate, guards, testes das travas
docs/               guias/, decisoes/ (ADRs), banco/, diagnóstico e débito técnico
.claude/            configuração para trabalhar com IA
ferramentas/        terminais por tarefa (abrir, fechar, vigias, limpeza)
```

## Documentação

- Conferência no GitHub: `.github/workflows/ci.yml` roda tipos, lint, testes, migrations e travas em todo PR.
- Guias: `docs/guias/` (publicar, adotar em projeto existente, jeito de trabalhar com a IA, vários terminais, novo módulo, usuários e papéis…).
- Decisões: `docs/decisoes/` (conferência local do token, login oficial…).
