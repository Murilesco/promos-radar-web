# Publicar em produção (Vercel)

Um caminho só: `npm run publicar` (`scripts/publicar.mjs`). Não use `npx vercel --prod` solto.

## Antes, uma vez por máquina

- `npx vercel login` com a conta dona do projeto; a pasta já tem `.vercel/project.json` (projeto `promos-radar-web`).
- Variáveis de ambiente no painel da Vercel (Production), as mesmas do `.env.example`:
  `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL`,
  `GMAIL_USUARIO`, `GMAIL_SENHA_APP` (e `NEXT_PUBLIC_APP_NOME`/`APP_NOME` se quiser outro nome).
  Nunca defina `PROMOS_RADAR_API_LOCAL_URL` na Vercel: ela só faz sentido no PC do pipeline.

## Por que juntar na `main` não publica

O projeto da Vercel está ligado ao GitHub: todo PR ganha um endereço de teste (preview). O `vercel.json` desliga
só a publicação automática da `main` (`git.deploymentEnabled.main = false`), para produção ter um caminho só.

## Publicar

1. PR juntado na `main`, `git pull` na sua máquina.
2. `npm run publicar -- --ensaio` — confere estado do git, mostra os commits desde a última publicação e roda tipos, lint, testes e travas. Não publica nada.
3. `npm run publicar` — faz o mesmo, publica (`vercel deploy --prod`), roda o teste de fumaça em produção e move a tag `producao` para o commit publicado.

Publicar exige o «sim» do dono por operação (`docs/guias/jeito-de-trabalhar.md`), salvo se o `CLAUDE.md` registrar «produção liberada».

## Voltar atrás

- `npx vercel rollback` volta a produção para o deploy anterior (em segundos, sem build).
- Depois, corrija na `main` e publique de novo pelo caminho normal; a tag `producao` só anda quando o teste de fumaça passa.

## Login (Supabase + Google)

- O Google volta para `/auth/callback`, que repassa para `/api/auth/callback`. O endereço `/auth/callback` do domínio de produção (e do `localhost:3000`) precisa estar na lista de redirecionamento do Supabase (Authentication → URL Configuration).
- Mudança de login se testa num endereço de preview, nunca direto na produção.

## Migration

Separada da publicação, também só com o «sim» do dono: `npm run migrate` com `DATABASE_URL` apontando para o Supabase (string de conexão do «Session pooler»). Ver `docs/debito-tecnico.md`.
