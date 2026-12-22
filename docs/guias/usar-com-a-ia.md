# Usar este projeto com a IA

Este repositório já vem com um «pacote da IA» na pasta `.claude/` mais dois arquivos na raiz: `CLAUDE.md` (regras do projeto) e `soul.md` (o jeito de trabalhar). A IA lê os dois no começo de cada sessão. As regras de conversa (perguntas, status no fim, autorizações) estão em `docs/guias/jeito-de-trabalhar.md`; trabalhar várias tarefas em paralelo, em `docs/guias/varios-terminais.md`.

## 1. Ao criar um projeto novo (10 minutos)

1. Abra `CLAUDE.md` e preencha tudo que está entre chaves duplas: nome, domínio, quem decide produto, papéis, endereço de produção. Apague o aviso do topo.
2. Abra `soul.md` e preencha propósito, quem decide e preferências pessoais (ou apague a seção 6).
3. Rode `node scripts/guard-claude-md.mjs`: confere que todo caminho citado no `CLAUDE.md` existe.
4. Se o projeto tem assunto novo (ex.: «agendamento», «receitas»), acrescente uma seção em `docs/arquitetura/convencoes-por-dominio.md` e uma linha em `DOMINIOS` no gancho `.claude/hooks/lembrete-convencao.mjs`.

## 2. O que a IA faz sozinha (ganchos)

Ganchos são pequenos programas que o Claude Code roda em momentos fixos. Configuração em `.claude/settings.json`.

| Gancho | Quando | O que faz | Bloqueia? |
|---|---|---|---|
| `bloqueia-push-vazamento` | antes de `git push` | roda a trava anti-vazamento; reprovou = push barrado | **sim** |
| `pre-edit-warn` | antes de editar | avisa se o arquivo é sensível (migration já aplicada, trava, `.env`, filtro de entrada…) | não |
| `lembrete-convencao` | antes de editar | aponta a seção de `convencoes-por-dominio.md` do assunto; em arquivo novo, lembra de reusar antes de criar | não |
| `post-edit-notify` | depois de editar | sugere o agente especialista da área (ex.: migration → `dba`) | não |
| `pre-compact` | antes de resumir a conversa | grava o estado bruto do git (branch, arquivos sem commit) | não |
| `session-start` | ao abrir a sessão | lembretes essenciais em poucas linhas | não |

Só o primeiro trava; os outros **aconselham**. Aviso demais vira ruído, por isso existe o registro abaixo.

### Revisar os avisos (de tempos em tempos)

Cada disparo de `lembrete-convencao`, `post-edit-notify` e `pre-compact` fica registrado fora do repositório (em `CLAUDE_AVISOS_DIR` ou `~/.claude/telemetry/`). Para ler:

```
node scripts/revisar-avisos.mjs        # últimos 30 dias
node scripts/revisar-avisos.mjs 90
```

- **🔺 dispara todo dia** e é sempre relevante → não é conselho, é requisito: vire trava (com contraprova).
- **Dispara pouco** → saudável.
- **Nunca dispara** → regra morta (o padrão não casa mais): apague ou conserte.

## 3. Agentes (especialistas)

Em `.claude/agents/`. A IA os aciona sozinha pelo assunto, ou peça pelo nome («use o agente `dba` para revisar esta migration»).

| Agente | Use para |
|---|---|
| `po` | transformar pedido vago em spec com critério de pronto |
| `dba` | tabela, migration, RLS, consulta lenta |
| `desempenho` | lentidão: mede, corrige o mínimo, prova o ganho |
| `seguranca` | login, permissão, rota, upload, dado pessoal |
| `design-de-tela` | tela nova ou mudança visual (reuso, temas, estados) |
| `qa` | provar que funciona e que o antigo não quebrou |
| `publicacao` | levar ao servidor com ensaio, backup e volta automática |
| `pmo` | saúde do projeto, melhorias priorizadas, rotina de trabalho, riscos |
| `integracoes` | ligar a serviço de fora: contrato, erros, o que fazer quando cai |
| `investigador` | problema relatado por usuário: causa com prova, só leitura |
| `conteudo` | guia de uso, perguntas frequentes, glossário, texto de tela |

Agente novo: crie `.claude/agents/<nome>.md`. **Cuidado com o YAML do topo:** se a `description` tiver dois-pontos seguido de espaço, coloque a descrição inteira entre aspas duplas. O teste do pacote valida isso.

## 4. Skills (comandos)

- `/fechar [PR]`: confere, junta o PR na `main` e, se mexeu no app, faz o ensaio e **pede o seu «sim»** antes de publicar.
- `/investigar-erro [descrição]`: reproduz, testa hipóteses uma por vez e só propõe correção depois de provar a causa.
- `/pesquisar-antes [o que precisa]`: antes de construir, procura no projeto, em bibliotecas, skills e no GitHub; compara e decide entre usar pronto, estender, combinar ou construir.

## 5. Como conversar para dar certo

- Diga o **resultado** que quer e para quem, não a implementação. A IA propõe o caminho.
- Mudança grande: peça a spec primeiro, aprove, depois a implementação (`soul.md`, seção 4).
- Peça prova: «mostre como conferiu e o que ficou sem prova».
- A IA discorda quando o pedido parece errado; ouça o motivo antes de insistir.
- PC fraco: peça um processo pesado por vez (build, testes completos); durante o trabalho, teste por arquivo.

## 6. Provar que o pacote funciona

```
node .claude/hooks/testes/testar-pacote-ia.mjs
node scripts/testing/test-hooks-claude.mjs
```

O primeiro confere o YAML dos agentes e skills (precisa de `npm ci` para o `js-yaml`), os ganchos acima, o registro de disparos e o `settings.json`. Inclui contraprovas (arquivo comum **não** gera aviso). O segundo prova o bloqueio de push com vazamento.

## 7. Limites

- Os ganchos de aviso não impedem nada; quem decide é a pessoa. A única trava automática da IA é a do `git push`.
- Nada de segredo em arquivo de configuração da IA: `.claude/settings.json` é versionado.
- A IA nunca deve ler nem imprimir `.env`: o `settings.json` já nega essa leitura.
