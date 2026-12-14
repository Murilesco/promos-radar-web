# Convenções por domínio

Uma seção por assunto do modelo. O gancho `.claude/hooks/lembrete-convencao.mjs` aponta para a seção certa
quando alguém (pessoa ou IA) escreve numa pasta daquele assunto; por isso os **títulos abaixo não devem mudar**
(a âncora do link é o título). Domínio novo do seu projeto: acrescente uma seção aqui **e** uma linha em
`DOMINIOS` no gancho, no mesmo PR.

Formato de cada seção: **Regra** (o que vale), **Onde** (arquivos), **Armadilhas** (o que já dá errado).

## Usuários e papéis

- **Regra:** papel é dado (tabela `papeis`), não lista fixa no código. Papel e bloqueio mudam só pelas funções
  do banco `admin_definir_papel` e `admin_definir_ativo`; elas protegem o último administrador. Para tirar acesso, bloqueie (não exclua).
- **Onde:** `src/app/(painel)/administracao/usuarios/`, `migrations/0004_usuarios_admin.sql`, guia `docs/guias/usuarios-e-papeis.md`.
- **Armadilhas:** gravar papel direto pela tela (o banco deve recusar); esquecer que token de usuário bloqueado vale até expirar
  (ação sensível confere também no banco); usar a identidade errada ao gravar chave estrangeira para usuários.

## Permissões

- **Regra:** permissão = módulo × ação por papel. A fonte da verdade é o banco (`fn_tem_permissao`); o menu e os botões só refletem.
  Tela nova com permissão que o banco não conhece é defeito (aviso de «módulo órfão»).
- **Onde:** `src/app/(painel)/administracao/permissoes/`, `src/lib/auth/permissoes.ts`, `migrations/0005_permissoes.sql`, `docs/guias/novo-modulo.md`.
- **Armadilhas:** esquecer a migration de permissão ao criar módulo; escrever política de RLS sem `fn_tem_permissao`; liberar tudo ao papel novo.

## Cadastros (Grade)

- **Regra:** toda entidade nasce com a sua Grade; não se escreve tela de lista à mão. Consulta paginada com desempate por `id`,
  colunas explícitas (nunca `select *`), exclusão vai para a lixeira.
- **Onde:** `src/components/shared/grade-cadastro/`, modelo em `src/components/cadastros/itens/`, guia `docs/guias/grade-de-cadastros.md`.
- **Armadilhas:** recriar lista paralela; paginar sem desempate (repete ou pula linha); filtro de lista aceitar texto livre sem limpar.

## Lixeira

- **Regra:** «excluir» = mover para a lixeira (`deleted_at`). Só as funções `fn_lixeira_enviar`, `fn_lixeira_restaurar` e
  `fn_lixeira_apagar_de_vez` mexem nisso; só administrador apaga de vez. Rota com chave de serviço que lê tabela com lixeira filtra `deleted_at`.
- **Onde:** `migrations/0006_lixeira.sql`, `src/app/(painel)/administracao/lixeira/`, trava `scripts/guard-lixeira.mjs`, guia `docs/guias/lixeira.md`.
- **Armadilhas:** `.delete()` direto em tabela do catálogo; gravar `deleted_at` à mão (a trava e o gatilho barram); esquecer de registrar a tabela no catálogo.

## Anexos

- **Regra:** metadados em `public.anexos` (RLS por permissão do módulo), bytes em disco (`ANEXOS_DIR`), servidos só por `/api/anexos/[id]`.
  Nome do arquivo no disco é um uuid; o caminho passa por `caminhoDoAnexo`; confere tipo, tamanho e assinatura dos bytes.
- **Onde:** `src/lib/anexos/`, `src/app/api/anexos/`, `src/components/shared/anexos/`, `docs/decisoes/005-anexos-em-disco.md`.
- **Armadilhas:** montar caminho com o nome enviado pela pessoa (caminho malicioso); servir de `public/`; esquecer o backup de `ANEXOS_DIR`.

## Histórico

- **Regra:** `audit_log` só acrescenta (o app não edita nem apaga). Guarda só os campos que mudaram; campos chamados senha, token ou secret nunca entram.
  Tabela nova auditada = gatilho `fn_auditar('<modulo>')`.
- **Onde:** `migrations/0008_historico.sql`, `src/components/shared/historico/`, guia `docs/guias/historico-e-anexos.md`.
- **Armadilhas:** registrar dado pessoal além do necessário; criar tabela de módulo sem o gatilho de auditoria.

## Tema e tokens

- **Regra:** toda cor vem de variável `--ds-*` (`src/styles/temas.css`) via Tailwind; dois temas (claro e escuro) com contraste AA.
  Componente com tokens mora em `src/components/ds/`; base crua em `src/components/ui/`.
- **Onde:** `src/styles/temas.css`, `tailwind.config.ts`, `src/components/ds/`, `src/lib/tema.ts`.
- **Armadilhas:** cor fixa em hex dentro do componente; conferir só um tema; criar `DsAlgo` novo sem procurar um existente.
