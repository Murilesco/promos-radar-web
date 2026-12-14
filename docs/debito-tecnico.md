# Débito técnico

Atalho consciente entra aqui no mesmo PR que o criou. Item sem **gatilho de retomada** não é registro, é desejo.

| Severidade | O que ficou | Por quê | Gatilho de retomada | Aberto em |
|---|---|---|---|---|
| alta | Migrations do modelo (usuários, papéis, permissões, chamados) **não aplicadas** no Supabase. Sem elas, `exigirPermissao` devolve 500 e curadoria, administração e chamados não funcionam. | Falta acesso SQL ao banco (string de conexão) nesta máquina. | Assim que houver `DATABASE_URL` no `.env.local`: auditar (só leitura), adaptar as migrations e aplicar. | 2026-12-14 |
| alta | Banco do pipeline (promocoes, catalogo_produtos, lojas, alertas_usuarios, view catalogo_com_ofertas) **não versionado** no repositório; RLS e privilégios do `anon` não auditados. | Mesmo motivo (sem acesso SQL). Só a leitura pela API foi conferida (ver diagnóstico). | Junto com o item acima: `pg_dump --schema-only` / consultas da seção «Auditar o banco» do guia de adoção. | 2026-12-14 |
| alta | Qualidade do catálogo: produtos com nome lixo («Acesso», «Produto», «Mensagem de comissão», frase do LLM) acumulam milhares de ofertas e preços de centavos. | Problema do pipeline Python (classificador/matching), não do site. O site já descarta oferta sem palavra do nome na página de produto. | Próxima tarefa do pipeline; até lá, curadoria manual. | 2026-12-14 |
| média | Exemplos do modelo que o site não usa ainda (Lixeira, Grade de cadastros, `migrations/0003` itens, `0009` anexos). | Teste de migrations e travas dependem deles; remover agora exigiria reescrever o teste sem banco real para conferir. | Ao adaptar as migrations para o Supabase (item 1). | 2026-12-14 |
| média | Escrita nas tabelas do pipeline usa a chave de serviço depois de `exigirPermissao`, não RLS com o token da pessoa. | As tabelas não têm política de escrita e são do Python; a conferência é no banco (`fn_tem_permissao`). | Quando as migrations entrarem: políticas `curadoria` nas tabelas e trocar para o cliente da pessoa. | 2026-12-14 |
| baixa | Foto de reserva (`/api/thumbnail`, busca do Mercado Livre) volta vazia para a maioria dos produtos. | A busca pública do Mercado Livre passou a exigir credencial. | Se a falta de foto incomodar: usar o token do app ML que o pipeline já tem, no servidor. | 2026-12-14 |
| baixa | Teste e2e (`.claude/testes/e2e`) e visual ainda falam do exemplo «Itens». | Fora do caminho crítico. | Ao escrever o primeiro cenário e2e do site. | 2026-12-14 |

Severidade: **alta** (risco de dado, segurança ou queda), **média** (piora com o crescimento), **baixa** (incômodo).
