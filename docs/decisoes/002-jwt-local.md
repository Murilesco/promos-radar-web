# ADR-002 — Conferir o token de login localmente no filtro de entrada

- **Status:** aceita
- **Contexto:** o filtro de entrada (`src/proxy.ts`) roda em TODO pedido. Perguntar ao servidor de login se o token
  vale (uma ida e volta de rede) a cada página e a cada chamada de API soma dezenas a centenas de milissegundos.
- **Decisão:** conferir o token **dentro do app**, com a biblioteca `jose` e o `JWT_SECRET` (HS256, o mesmo segredo
  do GoTrue e do PostgREST — ver ADR-004). Confere assinatura, expiração, audiência e papel `authenticated`;
  recusa `alg: none` e qualquer outro algoritmo. Falhou = 401 (API) ou volta ao `/login` (página). Não existe
  «plano B» que aceite token inválido.
- **Renovação:** o proxy lê a sessão com `getSession()` do `@supabase/ssr`, que renova o token expirado usando o
  refresh token e devolve o cookie novo na resposta. O servidor de login só é chamado nessa renovação.
- **Consequências:**
  - O proxy injeta `x-app-user-id` e `x-app-user-email`; antes, apaga esses cabeçalhos de qualquer pedido de fora.
  - Token revogado (ex.: usuário bloqueado) continua valendo até expirar (1 h por padrão): para ação sensível,
    confira também no banco (`get_my_role()` já considera `ativo = false`).
  - `JWT_SECRET` é segredo de servidor. Quem o tem forja qualquer usuário: nunca no navegador, nunca no git.
- **Prova:** `npm run test:unit` (conferência do token) e `npm run test:proxy` (app real: anônimo, logado, cabeçalho
  forjado, token ruim).

## Atualização (14/12/2026) — Supabase na nuvem com chave assimétrica

- O projeto do Supabase assina os tokens de usuário com **ES256** e publica a chave pública em
  `<SUPABASE_URL>/auth/v1/.well-known/jwks.json`. O app passa a conferir por essa chave (`jwksDoSupabase`,
  baixada uma vez e guardada em cache pelo `jose`): não existe segredo de assinatura no app.
- `JWT_SECRET` continua aceito para projeto com chave legada HS256; se estiver definido, o modo HS256 vale.
  Um modo nunca aceita o algoritmo do outro (teste «troca de algoritmo» em `src/lib/auth/jwt-local.test.ts`).
