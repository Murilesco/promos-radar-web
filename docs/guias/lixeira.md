# Lixeira

«Excluir» = mover para a lixeira (`deleted_at` preenchido, registro em `public.lixeira` com nome, motivo, quem e quando).
Restaurar volta o registro. Só o administrador **apaga de vez**, e só o que já está na lixeira.

- Tudo passa por 3 funções do banco: `fn_lixeira_enviar`, `fn_lixeira_restaurar`, `fn_lixeira_apagar_de_vez`
  (conferem permissão, aceitam só tabelas do catálogo, usam `format('%I')`).
- Um gatilho (`fn_guard_deleted_at`) barra qualquer mudança de `deleted_at` fora das funções.
- `npm run guard:lixeira` barra no código: `deleted_at` em update/insert e `.delete()` direto em tabela do catálogo
  (contraprova: `npm run test:guard-lixeira`). Exceção numa linha: comentário `lixeira-ok: motivo`.
- Tela: `/administracao/lixeira` (Grade). Nas telas de cadastro a Grade usa `excluir` com texto «Mover para a lixeira».

## Entidade nova na lixeira (3 passos)
1. A tabela tem `deleted_at timestamptz` e a coluna de nome.
2. Migration: `INSERT INTO public.lixeira_catalogo (tabela, modulo, rotulo, coluna_nome)` e o gatilho
   `BEFORE UPDATE ... EXECUTE FUNCTION public.fn_guard_deleted_at()` na tabela (modelo: `0006_lixeira.sql`).
3. Na Grade: `somenteVazios: ['deleted_at']` e `excluirUm` chamando `fn_lixeira_enviar`.
