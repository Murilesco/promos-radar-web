# Vários terminais: uma orquestradora e um terminal por tarefa

Como trabalhar várias tarefas em paralelo com o Claude Code no VS Code, sem derrubar um PC fraco. As regras de conversa estão em `docs/guias/jeito-de-trabalhar.md`; as ferramentas, em `ferramentas/terminais/`.

## 1. Os papéis

- **Orquestradora:** a sessão principal, onde o dono do produto conversa. Ela abre e fecha os terminais, faz todas as perguntas ao dono (uma por vez), dá a «vez» para tarefa pesada, junta os PRs, publica (com o sim do dono) e responde a quem pediu.
- **Terminal de tarefa:** uma sessão do Claude Code por tarefa, numa cópia separada do código (*worktree*) numa das 3 **vagas fixas** `<repo>-vaga-1..3`, na branch `tarefa/<N>`, criada da `main` mais nova. A vaga é reaproveitada entre tarefas porque o Claude pergunta «confiar nesta pasta?» só na primeira vez de cada caminho: o dono aprova cada vaga uma vez e nunca mais (pasta com nome da tarefa pediria aprovação a cada tarefa). Qual vaga cada tarefa usa fica em `~/.modelo-tarefas/vagas/<N>.txt`. Investiga, corrige, testa e abre o PR. Não junta, não publica e não pergunta direto ao dono: manda a pergunta para a orquestradora.
- Tarefa que nasce de outra recebe o número com letra: `#12-A`, `#12-B`. Só trabalho sem tarefa de origem ganha nome próprio.

## 2. Limites (PC de 2 núcleos e 16 GB)

- **No máximo 3 terminais trabalhando** ao mesmo tempo, e só com mais de 3 GB de RAM livre.
- **Terminal novo só depois que o anterior fechou** e os processos dele (node, grep, ssh) foram encerrados.
- **Tarefa pesada só com a vez:** instalar dependências (`npm ci`), checagem de tipos, lint, testes, build, subir o app e publicar rodam quando a orquestradora manda «vez de checagem para você». Ao terminar, o terminal manda «vez liberada». Ler, escrever spec e editar são livres.
- **Testes com `--maxWorkers=1`**, em sequência: `npm ci` → tipos → lint → testes.
- **Um app de teste por terminal**, derrubado ao fim do teste (confira a porta).
- **CPU ≥ 90%:** nenhuma vez nova até baixar. **Disco < 5 GB:** nenhum `npm ci`; limpe antes (`limpar-disco.ps1` e as pastas de tarefas encerradas).
- **Um terminal publica por vez.**

Os vigias ajudam: `vigia-memoria.ps1` (encerra busca ou script acima de 4 GB e anota memória baixa) e `vigia-cpu.ps1` (avisa CPU alta e programa de fora pesado).

## 3. Ciclo de uma tarefa

1. **Abrir:** `powershell -NoProfile -File ferramentas/terminais/abrir-tarefa.ps1 -Numero 12 -Repo <caminho do repositório> -Orquestradora "<nome desta sessão no ListAgents>"`. O script cria a worktree, **copia o `.env.local` e o `.env` do repositório principal para a vaga** (só se existirem, se a vaga ainda não os tem e se o git os ignora; copia o arquivo inteiro sem ler o conteúdo, porque sem eles todo build do terminal quebra) e deixa o pedido; a extensão do VS Code abre a aba «Tarefa #12» já com o Claude rodando, **sem tirar a tela da orquestradora**.
2. **Trabalho:** o terminal segue `ferramentas/terminais/prompt-tarefa.txt` e conversa com a orquestradora por `SendMessage`.
3. **Abrir o próximo:** quando um terminal avisa que **abriu o PR** (o pesado acabou) ou **terminou sem código**, a orquestradora abre a próxima tarefa da fila, sem perguntar. Ordem: erros antes de funcionalidade; dentro disso, impacto maior e tamanho menor primeiro. Funcionalidade nova passa pelos portões de spec.
4. **Fechar (na hora, sem guardar a pasta):** o terminal grava o relatório de encerramento e manda como última mensagem; a orquestradora confere que o arquivo existe e roda `ferramentas/terminais/fechar-tarefa.ps1 -Numero 12 -Repo <caminho>`. O script fecha a aba, encerra os processos da pasta, confere que a cópia está limpa e sem commit fora da `main`, apaga `node_modules`, remove a worktree e a branch, e informa o disco livre.
5. **Registrar** na fila (`~/.modelo-tarefas/fila.md`): o que foi publicado, respondido e o que ficou.

## 4. Cuidados que já custaram caro

- **Mesmo modo de permissão** na orquestradora e nos terminais (o script abre com `--permission-mode auto`). *Porquê:* com modos diferentes, as mensagens entre sessões ficam retidas.
- **Mensagem retida num terminal:** veja a seção «Mensagem retida» logo abaixo.
- **Prompt inicial sem aspas duplas** (use ' ou «»). *Porquê:* o PowerShell corta o argumento na aspa e o terminal recebe meia instrução.
- **O nome da orquestradora muda** a cada sessão ou retomada: passe o atual ao abrir e avise os terminais vivos.
- **Terminal parado há mais de 1 hora** («waiting»): mande mensagem pedindo para continuar. Limite de uso não se fura; clique de autorização é com o dono.
- **PC reiniciou ou o VS Code fechou:** sem esperar o dono pedir, confira `ListAgents`, a fila, os PRs abertos e as tarefas em aberto; reabra cada terminal com `-Retomar <id da conversa>` na mesma pasta e mande o que mudou.
- **Recarregar a janela** (depois de mudar a extensão): crie o arquivo `~/.modelo-tarefas/recarregar`. Os terminais sobrevivem à recarga.

### Mensagem retida

Se um terminal abre num modo de permissão diferente do da orquestradora, **as mensagens dela ficam retidas até o dono aprovar na aba daquele terminal**. O sintoma é o terminal «surdo»: a mensagem foi enviada e nada acontece.

- **A orquestradora não reenvia** a mesma mensagem (reenviar só empilha cópias que chegam todas juntas depois da aprovação).
- **Avisa o dono**, numa linha: qual terminal, que há mensagem esperando aprovação na aba dele e o que ela diz.
- Para confirmar que o problema é o modo, teste outro terminal que sempre recebeu; se também retiver, o modo que mudou foi o da orquestradora.
- Para não repetir: abra os terminais pelo `abrir-tarefa.ps1` (ele já usa o mesmo modo, `--permission-mode auto`).

## 5. Checagem automática de hora em hora

Na orquestradora, logo no início de toda sessão (nova ou retomada), crie um agendamento recorrente (`CronCreate`, expressão `13 * * * *`) com o texto abaixo. Ele morre quando a sessão acaba e expira em alguns dias: confira com `CronList` e recrie sem perguntar.

```
CHECAGEM AUTOMÁTICA DA FILA (de hora em hora; se este agendamento avisar que é a última vez, RECRIE-O na hora, sem perguntar).
1. Consulte as tarefas abertas. ADAPTE: de onde vêm as suas tarefas (issues do GitHub com gh issue list, tabela de chamados do sistema, quadro de tarefas).
2. Rode ListAgents e leia ~/.modelo-tarefas/fila.md. Terminal em «waiting» ou parado há mais de 1 h: mande mensagem pedindo para continuar.
3. Veja RAM livre ((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory), DISCO livre ([math]::Round((Get-PSDrive C).Free/1GB,1)) e CPU (diferença de (Get-Process).CPU em 5 s ÷ número de núcleos). Disco < 5 GB: nenhum npm ci; limpe node_modules de terminais parados e pastas de tarefas encerradas e avise. CPU ≥ 90%: não dê vez nova até baixar.
4. Abra na hora, com abrir-tarefa.ps1, cada tarefa aberta que não tem terminal e não está pausada por decisão escrita do dono. Limite: no máximo 3 terminais trabalhando, RAM > 3 GB, uma tarefa pesada por vez. Tarefa aberta há dias sem terminal NÃO é «pendência antiga»: confira o que falta de fato.
5. Ao abrir alguma, avise o dono numa linha. Se não houver nada novo, só o status curto.
```

## 6. Instalar as ferramentas (uma vez por PC)

1. **Extensão do VS Code:** `node ferramentas/terminais/empacotar-extensao.mjs` e depois `code --install-extension <arquivo .vsix gerado>` (ativa na hora, sem recarregar). **Não copie a pasta à mão** para `~/.vscode/extensions`: o VS Code só carrega extensão registrada, e a cópia fica parada sem aviso. Ela só atende pedidos cujo campo `repo` é a pasta aberta na janela **ou fica dentro dela** (janela aberta numa pasta com vários projetos). Para provar: deixe um pedido de teste em `~/.modelo-tarefas/abrir/` e veja o arquivo sumir e a aba abrir.
2. **Vigia de memória a cada minuto, sem janela:** no Agendador de Tarefas do Windows, crie a tarefa «vigia de memoria», gatilho a cada 1 minuto, ação `wscript.exe "<caminho>\ferramentas\terminais\vigia-memoria.vbs"`.
3. **Vigia de CPU:** rode `vigia-cpu.ps1` em segundo plano na orquestradora (cada linha impressa é um aviso).
4. **Gancho de busca gigante:** já vem ligado em `.claude/settings.json` deste projeto. Para valer em todos os projetos, copie a mesma entrada para `~/.claude/settings.json`.
