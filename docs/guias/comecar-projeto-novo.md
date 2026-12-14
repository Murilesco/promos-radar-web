# Começar um projeto novo, sem esquecer nada

Do botão «Use this template» do GitHub até o primeiro deploy. O repositório já está marcado como modelo. **A versão oficial do modelo é sempre a `main` mais recente**: não há versão numerada nem etiqueta; é sempre dela que se começa.

Cada passo diz como saber que deu certo. Não pule a ordem: os primeiros passos evitam os esquecimentos mais caros.

## 1. Criar o repositório

1. No GitHub, abra o modelo e clique em **Use this template → Create a new repository**. Escolha o dono, o nome e **privado** (só vire público se for decisão sua).
2. Clone o repositório novo no seu PC e entre na pasta.
3. Confira: `git log --oneline` mostra o histórico do modelo e `git remote -v` aponta para o **seu** repositório.

## 2. Instalar

1. Node 24 (arquivo `.nvmrc`) e `npm ci`. O `npm ci` liga sozinho os ganchos do git (a trava anti-vazamento roda no commit e no envio).
2. Confira: `npm run tsc:check` e `npm run test:unit` passam, ainda sem nada seu.

## 3. Preencher os marcadores `{{...}}`

1. **`app.config.ts`:** troque o texto depois do `||` de `slug` (hoje `'meu-app'`) pelo identificador do projeto (minúsculas, sem espaço), o `nome` e a `descricao`. **Trocar o slug é o que «inicia» o projeto**: a partir daí a trava `scripts/guard-marcadores.mjs` passa a reprovar marcador `{{NOME}}` esquecido.
2. **`CLAUDE.md`:** nome, domínio, quem decide produto, papéis, endereço de produção. Apague o aviso do topo.
3. **`soul.md`:** propósito, quem usa, quem decide, preferências. Apague o aviso do topo.
4. **`README.md`:** troque o título e a descrição pelos do projeto e apague o que for só do modelo.
5. Confira: `node scripts/guard-marcadores.mjs` diz «nenhum marcador sobrando».

## 4. Variáveis de ambiente (`.env`)

1. Copie o arquivo de exemplo para `.env.local` (ele é **ignorado pelo git**) e preencha `APP_NOME` e `APP_SLUG` (o mesmo slug do passo 3). Segredo nunca vai para o git, nem em log.
2. `npm run chaves:gerar` cria as chaves do desenvolvimento local (também fora do git).
3. Confira: `git status` **não** mostra `.env.local` como arquivo novo.

## 5. Banco, migrations e primeiro administrador

1. Siga `docs/guias/banco-local.md`: subir o banco com Docker e rodar `npm run migrate`.
2. Prove sem Docker, antes de confiar: `npm run test:migrations` (Postgres em memória) e `node scripts/guard-rls.mjs` (RLS ligada, nenhuma política aberta, `anon` sem privilégio).
3. Cadastre-se pela tela de login e **promova a conta a administrador por SQL** (comando em `banco-local.md`, seção «Primeiro administrador»). Ninguém vira admin pela tela.
4. Confira: `npm run dev`, entre com a conta e veja o menu de administração.

## 6. Trocar o exemplo pelo que é seu

Remova ou troque a entidade «Itens» e crie seus módulos: `docs/guias/adaptar-por-projeto.md` e `docs/guias/novo-modulo.md`. Cores: tokens `--ds-*` em `src/styles/temas.css`.

## 7. Travas e conferência no GitHub

1. Antes de cada commit: `npm run tsc:check`, `npm run lint`, `npm run test:unit`. Antes de enviar: `npm run guards`. Uma vez: `npm run test:guards`.
2. O GitHub roda a mesma bateria em todo PR (`.github/workflows/ci.yml`). Na página do repositório, em **Settings → Branches**, proteja a `main` exigindo a conferência «conferir» antes de juntar.
3. Se for usar a trava anti-vazamento com termos do seu mundo: `git config --local guard.proibidas <arquivo fora do repositório>` (explicação no README).
4. Confira: um PR de teste mostra a conferência verde.

## 8. Escolher: produção liberada ou não

Decida agora e escreva no `CLAUDE.md`:

- **Não liberada (padrão):** a IA só publica e só aplica migration em produção com o «sim» explícito do dono, por operação.
- **Liberada:** só para projeto **sem cliente nem usuário real**. A IA publica sem pedir o «sim» e avisa depois, com prova e como voltar. Registre **uma linha** no `CLAUDE.md` (texto em `docs/guias/jeito-de-trabalhar.md`, seção «Decisões e limites»). Entrou usuário real? Apague a linha.

## 9. Publicar pela primeira vez

1. Configure o servidor e o `deploy.conf` e rode o ensaio: `docs/guias/publicar.md` (seções 1 a 3). O ensaio (`--dry-run`) não muda nada.
2. Publicar só pelo caminho: branch → PR → `main` → publicação (`npm run publicar`). Nunca commit direto na `main`.
3. Promova o primeiro administrador no banco de produção (comando no `publicar.md`, passo 5 da primeira vez).
4. Confira: o teste de fumaça do próprio script passa e você consegue entrar com a conta de administrador.

## Lista rápida

- [ ] Repositório criado do modelo, privado
- [ ] `npm ci`, tipos e testes passando
- [ ] Slug trocado e nenhum `{{...}}` sobrando
- [ ] `.env.local` preenchido e fora do git
- [ ] Migrations aplicadas e `guard-rls` verde
- [ ] Administrador criado
- [ ] `main` protegida e conferência verde no PR
- [ ] «Produção liberada» decidida e registrada (ou não)
- [ ] Primeiro deploy com ensaio e teste de fumaça
