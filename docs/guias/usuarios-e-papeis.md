# Usuários e papéis

- Quem se cadastra pela tela de login vira `usuario` (trigger do banco cria o perfil em `public.usuarios`).
- Tela `/administracao/usuarios` (só administrador), feita sobre a Grade: busca, filtros por papel e situação,
  editar nome, e **em lote** trocar papel e bloquear/ativar.
- Papel e bloqueio mudam **só** pelas funções `admin_definir_papel` e `admin_definir_ativo` (migration 0004):
  conferem que quem pede é administrador, não deixam bloquear a si mesmo nem remover o último administrador ativo.
  O token do usuário só consegue editar o próprio nome (GRANT por coluna).
- Não há «excluir»: para tirar acesso, bloqueie. Não há «novo»: convidar pessoas por e-mail exige a chave de serviço
  do backend (extensão do projeto; ver `createServiceClient()` em `src/lib/supabase/server.ts`).
- Primeiro administrador: promova pelo banco (`UPDATE public.usuarios SET papel='admin' WHERE email='...'`) ou use o
  usuário de desenvolvimento (`npm run seed:dev`).
