# Grade de cadastros

Regra da casa: **toda entidade nasce com a sua Grade.** Não se escreve tela de lista à mão.
A Grade (`src/components/shared/grade-cadastro/`) entrega: busca rápida, filtros, ordenação no servidor,
paginação (20/50/100), colunas escolhidas pela pessoa (lembradas no navegador), exportar CSV,
seleção de linhas, editar em lote, excluir (um ou vários, em sequência, com resultado item a item)
e o estado no endereço (link, F5 e «voltar» não perdem a busca).

## Criar uma entidade nova (5 passos) — use `src/components/cadastros/itens/` como modelo

1. **Migration** da tabela (copie `migrations/0003_exemplo_itens.sql`): uuid, `created_at/updated_at`,
   `deleted_at` (lixeira), RLS ligada com políticas explícitas, `GRANT` só do necessário.
2. **Config** (`GradeConfig<SeuTipo>`): `fonteLeitura` (tabela ou view segura), `select` com colunas
   explícitas (nunca `*`), `buscaCampos`, `ordemPadrao`, `colunas` (helper `coluna(...)`), `filtros`,
   `somenteVazios: ['deleted_at']`.
3. **Ações** (`GradeAcoes<SeuTipo>`): `novo`/`editar` (diálogo com o seu formulário), `excluir`
   (`excluirUm` chama o caminho canônico), `lote` (campos editáveis em massa), `acoesLinha` (ícones extras).
   `pode(linha)` devolve `true` ou o **motivo** (aparece na dica do botão apagado).
4. **Página** em `src/app/(painel)/cadastros/<entidade>/page.tsx` renderizando `<GradeCadastro .../>`.
5. **Menu**: item em `src/lib/nav-config.ts`.

## Regras que a Grade já cumpre (não refaça)

- Consulta paginada com contagem exata e **desempate por `id`** (sem ele a paginação repete/pula linhas).
- Termo de busca limpo dos caracteres que quebram o `.or()` do PostgREST; filtros de lista só aceitam
  valores que existem na config (o endereço é entrada do usuário).
- Lote roda **um item por vez**, pula quem a regra recusa e nunca para no primeiro erro.
- CSV com separador `;`, BOM e proteção contra fórmula do Excel (`=`, `+`, `@`…). Limite de 5000 linhas.

## O que a Grade ainda NÃO tem (de propósito, ficou fora do modelo)

Painel de busca avançada (E/OU entre campos), aba de detalhes, subitens, filtros salvos e arrastar para
reordenar colunas. Se um projeto precisar, o ponto de extensão é `GradeConfig`/`GradeAcoes`.

## Testes

`npm run test:unit` roda as regras puras (consulta, endereço, lote) e o comportamento da Grade com um banco
de mentira em memória (`GradeCadastro.test.tsx`). Contra o banco de verdade só no ambiente com Docker.
