# Adaptar o modelo a um projeto

Exemplos **genéricos** de quatro tipos de projeto. Nomes de tabelas e telas são sugestões; troque pelo vocabulário do seu cliente.

## O que SEMPRE se faz (todo projeto)

1. `APP_NOME`, `APP_SLUG`, `app.config.ts`, cores (`src/styles/temas.css`).
2. Papéis: o modelo traz `admin` e `usuario`. Em `public.papeis` crie os do projeto (ex.: `instrutor`, `recepcao`). Papel novo nasce sem permissão; o administrador libera em `/administracao/permissoes`.
3. Entidade de exemplo «Itens»: use como **molde** (`migrations/0003_exemplo_itens.sql`, `src/components/cadastros/itens/`, página `/cadastros/itens`) e depois apague ou renomeie.
4. Menu em `src/lib/nav-config.ts`; módulo novo segue `docs/guias/novo-modulo.md`.
5. Preencher `CLAUDE.md` e `soul.md` (marcadores `{{...}}`).
6. Rodar a bateria (`npm run guards`, testes) e a trava anti-vazamento com a lista de termos do projeto.

**Receita de uma entidade nova** (cada entidade já nasce com a Grade): migration (tabela + RLS com `fn_tem_permissao` + gatilho de histórico `fn_auditar` + `lixeira_catalogo` + `anexos_catalogo`, se quiser) → `*-grade.tsx` com `GradeConfig` → página → item de menu → teste de RLS no PGlite.

## Aplicativo de academia

- **Entidades**: `alunos`, `planos`, `matriculas` (aluno × plano × vigência), `treinos` e `exercicios` (subitem do treino), `presencas`.
- **Papéis**: `admin`, `instrutor` (vê e edita treinos), `recepcao` (alunos, matrículas, presenças).
- Usar: Grade para tudo; **subitens** para exercícios de um treino; **anexos** para exame/atestado; **lixeira** para aluno removido; **histórico** para mudança de plano.
- Cuidado: dado de saúde é sensível (LGPD): permissões mínimas e sem anexos de exame para quem não precisa.
- Se houver app do aluno: papel `aluno` que enxerga só os próprios registros (política RLS por `auth.uid()`), não pelo módulo.

## Site de pacientes (clínica)

- **Entidades**: `pacientes`, `consultas` (agenda), `profissionais`, `prontuarios` (texto e anexos).
- **Papéis**: `admin`, `profissional` (só os próprios pacientes, RLS por profissional), `recepcao` (agenda, sem prontuário).
- Usar: página pública (`(publico)`) para apresentação e contato; painel para o restante; **histórico** obrigatório em prontuário (já grava quem mudou o quê); anexos em disco com backup criptografado.
- Cuidado: dado de saúde é **dado sensível**. Defina base legal, tempo de guarda e quem acessa; não coloque dados reais em desenvolvimento; ligue backup e teste a restauração.

## Página de padaria

- Normalmente só **site** (sem banco): `(publico)` com cardápio, horários e contato; apague `(auth)`, `(painel)`, `api/` e as migrations que não usar, e remova o proxy de login (ou deixe `rotasPublicas` com `/*`).
- Cardápio editável pela dona: aí vale a área administrativa mínima com **uma** entidade `produtos` (nome, preço, foto, ativo) e a Grade; o site público lê só os ativos.
- Se for só estático, considere hospedagem simples e desligue o que não usa para reduzir superfície.

## Página de cervejaria

- Igual à padaria, com `rotulos` (cervejas: estilo, teor, amargor, foto), `eventos` (degustações) e talvez `pedidos` por formulário (e-mail) sem pagamento no site.
- Se vender: entidades `produtos`, `pedidos`, `itens_pedido` (**subitens**), papel `atendimento`. Pagamento fica com um provedor externo; não guarde dado de cartão.
- Cuidado: restrição de idade para bebida alcoólica (aviso na entrada do site).

## Modo «site» sem banco

1. Em `app.config.ts`, deixe `rotasPublicas: ['/*']` (ou remova o `proxy.ts` e as rotas de login).
2. Apague `src/app/(auth)`, `(painel)`, `api/`, `src/components/cadastros`, `migrations/`, `infra/local`.
3. Rode `npm run build`; o app não precisa de nenhuma variável de ambiente do banco (o cliente de banco é criado só quando alguém o usa).
