# Criar um módulo novo (checklist)

Permissão = **módulo × ação** (`ver`, `criar`, `editar`, `excluir`) por papel. Administrador sempre pode tudo.
A regra que vale é a do **banco** (`fn_tem_permissao`); a tela só esconde/desabilita para a pessoa não esbarrar nela.

1. **Migration**: `INSERT INTO public.modulos (codigo, rotulo, ordem)` + a tabela da entidade com RLS usando
   `public.fn_tem_permissao('<modulo>', '<acao>')` em cada política (modelo: fim de `migrations/0005_permissoes.sql`).
   Se quiser um papel já com acesso, insira linhas em `public.permissoes`.
2. **Menu**: item em `src/lib/nav-config.ts` com `modulo: '<modulo>'` (só aparece para quem tem «ver»).
3. **Tela**: `usePermissoes().pode('<modulo>', '<acao>')` nas ações da Grade (devolva o motivo quando negar).
4. **Conferir** em `/administracao/permissoes`: o aviso «módulo no menu sem cadastro no banco» deve estar ausente.
5. **Teste**: acrescente checagens em `scripts/testing/test-migrations-pglite.mjs` (papel sem permissão é barrado).

Papel novo: crie em `public.papeis`; ele nasce sem permissões e o administrador libera pela tela.
