# Adotar o modelo num projeto que já existe

O README ensina a **começar** do modelo. Este guia é para o outro caso: já existe um app no ar (com usuários, banco e
hospedagem próprios) e você quer trazer o **jeito de trabalhar** e o **pacote da IA** sem reescrever o app.
Escrito a partir de uma adoção real (app Next.js + Supabase na nuvem + Vercel, com outros usuários usando).

## Regra de ouro

Traga o **processo**, não a **infraestrutura**. Docker, GoTrue próprio, `infra/` e as migrations do modelo só servem
se o projeto já for auto-hospedado. Num app em Vercel + Supabase nuvem, eles não entram.

| Traz quase sem mudar | Traz adaptando | Não traz (se a pilha for outra) |
|---|---|---|
| `docs/guias/jeito-de-trabalhar.md` | `CLAUDE.md` e `soul.md` (escritos do zero para o projeto) | `infra/`, `migrations/` do modelo |
| `.claude/skills/investigar-erro/` | `.claude/agents/` (caminhos, tokens de cor, banco, publicação) | Grade, lixeira, anexos (só se o app precisar) |
| `.claude/hooks/bloqueia-busca-gigante.mjs` | `.claude/skills/fechar/` (comando de publicar do projeto) | `scripts/publicar.sh` (é para servidor próprio) |
| `src/lib/datas.ts` + a regra do lint | `.claude/settings.json` (comandos liberados, `.env` bloqueado) | trava anti-vazamento, se o repositório for só seu |
| `.github/workflows/ci.yml` | `scripts/lint-com-base.mjs` (ver passo 3) | |

## Passo a passo (na ordem)

1. **Diagnóstico antes de mexer.** Peça ao agente `pmo` (e, se fizer sentido, `seguranca`, `integracoes`, `qa`) um
   diagnóstico do projeto: histórico de commits (quantos são correção?), como se publica hoje, o que não tem teste,
   onde o banco não está versionado. Salve em `docs/` com data. Pergunte ao dono só o que é decisão dele
   (quem usa o app, prioridade); o resto a IA responde lendo o código.
2. **Audite as instruções antigas da IA.** Projeto antigo costuma ter arquivos de regras (`REGRAS_*.md`, comandos em
   `.claude/commands/`) que **defendem erros** — por exemplo «o filtro de entrada deve deixar tudo passar» ou um
   comando que publica direto na `main`. Confira cada regra contra o código: o que é verdade vai para o `CLAUDE.md`
   novo; o resto sai. Regra falsa na instrução faz a IA repetir o erro com convicção.
3. **Auditar o banco de produção ANTES de confiar na RLS.** Ter a RLS escrita nas migrations não prova que o banco
   está assim: o que vale é o que está lá. Rode as consultas da seção «Auditar o banco de produção» (só leitura) e
   guarde o resultado em `docs/` com data. Achou política aberta ou privilégio de `anon`? Faça a contenção primeiro.
4. **Trava de conferência primeiro, correções depois.** Antes de corrigir qualquer coisa:
   - testes rodando com Vitest (`npm run test:unit`); se havia «testes» que só imprimem resultado, transforme em
     `it(...)` com `expect` — e faça a **contraprova** (quebre de propósito e veja reprovar);
   - lint com base: `node scripts/lint-com-base.mjs --gravar` grava os erros de hoje; daí em diante só erro **novo**
     reprova, e a base só diminui. Sem isso, ou o lint fica desligado, ou ninguém consegue commitar;
   - um comando único de conferir (tipos + testes + lint com base) e o mesmo comando no GitHub (`ci.yml`).
5. **Publicação por um caminho só.** Ver a seção «Vercel + Supabase nuvem» abaixo. Apague atalhos antigos de publicar
   (scripts `predeploy`, comandos de IA que fazem deploy) para não existirem dois caminhos.
6. **Só então as correções**, em PRs pequenos por assunto, cada uma com teste quando der. Prioridade quando há outros
   usuários: segurança e privacidade > dado errado (datas, cálculo) > erro escondido > aparência.
7. **Débito técnico escrito** (`docs/debito-tecnico.md`): o que ficou para depois e por quê. Banco sem versionar e
   backup nunca restaurado costumam estar na lista — trate cedo.

## Auditar o banco de produção

Num app que já existe, a RLS costuma estar pela metade: tabela sem RLS, política `USING (true)` para todo mundo e
o papel `anon` (visitante sem login) com **todos** os privilégios, inclusive `TRUNCATE`. Este último é o padrão do
Supabase na nuvem e a RLS não protege contra `TRUNCATE`. Todas as consultas abaixo são **só leitura** (`SELECT`),
rodam no editor SQL do banco de produção e não pedem o «sim» do dono; guarde a saída.

1. **Políticas** (olhe `roles`, `qual` e `with_check`; `{public}`, `{anon}` ou `true` são alerta):

   ```sql
   SELECT tablename, policyname, cmd, roles, qual, with_check
     FROM pg_policies WHERE schemaname = 'public' ORDER BY tablename, policyname;
   ```

2. **RLS ligada e quem é dono** (o dono da tabela ignora a RLS, a menos que ela seja forçada):

   ```sql
   SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity, pg_get_userbyid(c.relowner) AS dono
     FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') ORDER BY c.relname;
   ```

3. **Privilégios de `anon` e `authenticated`** (`anon` deveria aparecer vazio):

   ```sql
   SELECT grantee, table_name, string_agg(privilege_type, ', ' ORDER BY privilege_type) AS privilegios
     FROM information_schema.role_table_grants
    WHERE table_schema = 'public' AND grantee IN ('anon', 'authenticated')
    GROUP BY grantee, table_name ORDER BY grantee, table_name;
   ```

4. **Chaves estrangeiras** (a API usa cada uma para juntar tabelas num só pedido, o «embed»; sem a chave o
   Supabase devolve erro e a tela pode mostrar «vazio», veja o agente `qa`):

   ```sql
   SELECT conrelid::regclass AS tabela, conname, pg_get_constraintdef(oid) AS definicao
     FROM pg_constraint WHERE contype = 'f' AND connamespace = 'public'::regnamespace ORDER BY 1, 2;
   ```

**Contenção imediata** (enquanto a correção completa não sai). Isto **muda a produção**: só com o «sim» do dono, por
operação, e uma política de cada vez:

```sql
-- tira a política aberta das mãos do visitante, sem mudar o que quem tem login vê
ALTER POLICY nome_da_politica ON public.tabela TO authenticated;
-- e fecha o que o visitante tem em tabela (confirme antes que nenhuma página pública depende dele)
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
```

Depois, a correção completa: política com condição de verdade (dono do dado ou `fn_tem_permissao`) e as travas do
modelo (`scripts/guard-rls.mjs` e a migration `0011_anon_sem_privilegios.sql`) para não voltar.

## Vercel + Supabase nuvem (em vez de `infra/`)

O modelo publica em servidor próprio (`scripts/publicar.sh`). Quando a hospedagem é Vercel, monte um
`scripts/publicar` do projeto com estas etapas, nesta ordem, e nenhuma outra forma de publicar:

1. Recusa se não estiver na `main`, com a árvore limpa e igual à `origin/main`.
2. Mostra o que vai subir: commits e migrations novas desde a marca `producao` (tag do git).
3. Roda a conferência completa. Modo `--ensaio` para aqui (não publica nada).
4. `vercel deploy --prod`; depois, os passos do projeto que dependem da versão nova (ex.: sincronizar configuração).
5. Teste de fumaça: páginas públicas respondem (`/login`, `/manifest.json`) e página protegida sem sessão redireciona.
6. Move a tag `producao` para o commit publicado e envia a tag.

Cuidados que custaram caro:

- **Migration em produção é separada do deploy** e também só com o «sim» do dono. Versione o banco já existente com
  `supabase db pull` antes de criar migration nova.
- **Login:** teste mudanças de login num endereço de preview, nunca direto na produção. O endereço precisa estar
  liberado na lista de redirecionamento do Supabase (e no OAuth do Google, se houver).
- **Projeto Vercel não ligado ao GitHub** = nada publica sozinho; bom para manter o «sim» por publicação.
- O filtro de entrada (`src/proxy.ts`) só reconhece a sessão pelo nome do cookie (`sb-<projeto>-auth-token`, às vezes
  dividido em `.0`, `.1`). A proteção de verdade do dado é a RLS; o filtro só evita abrir telas sem login.

## Erros que se repetiram no app adotado (procure no seu)

- **Dia em UTC:** `toISOString().slice(0, 10)` grava o treino/pedido das 21h no dia seguinte. Use `src/lib/datas.ts`;
  o lint já barra o jeito errado.
- **Filtro de entrada que libera tudo:** um `startsWith('/')` na lista de rotas públicas torna toda rota pública.
  Tenha teste de rotas (`src/lib/auth/rotas.test.ts`).
- **Erro engolido:** `catch {}` em salvar/excluir deixa a pessoa achando que deu certo. Toda ação mostra erro na tela;
  excluir pede confirmação (ou vai para a lixeira).
- **Integração que confunde «fora do ar» com «credencial expirada»:** uma oscilação do serviço desconectava a conta.
  Só 400/401 do serviço de token é credencial inválida; rede, 5xx e tempo esgotado são temporários. Todo `fetch`
  externo com tempo limite. E erro num item do lote **não pode apagar** o aviso de pendência daquele item.
- **Parâmetros «protegidos» sem teste:** cenários que nunca leem a configuração não protegem nada. Trave os valores com
  um teste de foto (`toMatchSnapshot`) e faça a contraprova.
- **Segredos em log de CI:** passo de depuração que imprime o começo de chaves. Apague; segredo nunca aparece em log.
