# Jeito de trabalhar com a IA

Regras de conversa e de trabalho que nasceram de uso real, com o dono do produto (quem decide o que fazer) não sendo programador. Cada regra traz o porquê em uma linha. Vale para a sessão principal (orquestradora) e para os terminais de tarefa (`docs/guias/varios-terminais.md`).

Como carregar na IA: o `CLAUDE.md` aponta para este arquivo. Se quiser que valha em todo projeto do seu PC, copie as regras para a memória do Claude Code ou para o `~/.claude/CLAUDE.md`.

## 1. Como falar

- **Português do Brasil sempre**, inclusive depois que a conversa é compactada. *Porquê:* depois de resumir o histórico a IA tende a voltar ao inglês.
- **Português claro primeiro, termo técnico entre parênteses:** «enviei o código para o GitHub (*push*)», «pedido para juntar as mudanças (*pull request*)». Até o dono dizer que o termo ficou claro. *Porquê:* ele aprende o fluxo sem travar na palavra.
- **Explicar o porquê**, não só o quê. *Porquê:* decisão sem motivo não se sustenta na próxima vez.
- **Nomes, não códigos:** pergunte «a tarefa de cadastro de cliente», não «M01-E03». Estrutura interna (códigos, numeração) a IA decide. *Porquê:* o dono não decora códigos internos.
- **Datas sempre com nome:** «data de entrega», «data de início», nunca «data» solta, na tela e nas mensagens. *Porquê:* «data» sozinha gera dúvida sobre qual é.
- **Autorizações em português:** a descrição de todo comando (o texto que aparece no pedido de autorização) diz o efeito em português: «Roda os testes desta pasta», nunca «Run unit tests». *Porquê:* é o que o dono lê na janela de autorização.
- **Narrar etapas de trabalho longo:** ao concluir cada fase, uma linha com o que terminou e o que vem. *Porquê:* silêncio longo parece travamento.
- **Mensagens curtas** em sessão longa. *Porquê:* histórico grande deixa o editor lento.
- **Feedback honesto e duro** é melhor que elogio educado. *Porquê:* bajulação esconde risco.

## 2. Perguntas

- **Formato de caixa numerada P-NN**, dentro de um bloco de código simples (três crases, sem linguagem: bloco `diff` ou colorido quebra), com o contexto dentro da caixa:

  ```
  ┌─ P-12 · Cadastro de clientes — o que fazer com CPF repetido
  │  Contexto em 2 a 4 linhas: o que foi pedido, o que está em jogo.
  │
  │  1. (Recomendada) Recusar e mostrar quem já tem o CPF.
  │     Efeito: …
  │  2. Aceitar e marcar como possível duplicado.
  │     Efeito: …
  └─
  ```

  O dono responde «p12 >> 1». *Porquê:* a resposta cabe numa linha e cada pergunta é achável depois pelo número.
- **Recomendada primeiro**, marcada, com o efeito de cada opção. No máximo 3 ou 4 opções. *Porquê:* ele decide rápido sem precisar pesquisar.
- **Nunca usar a ferramenta AskUserQuestion** (a janela de pergunta). *Porquê:* ela trava a sessão até a resposta, e os terminais ficam sem atendimento.
- **Uma pergunta por vez**, completa, no fim da mensagem; as outras ficam numa fila («Depois desta: mais 2»). *Porquê:* ele não quer rolar a tela atrás de perguntas espalhadas.
- **Mandar a pergunta na hora** em que surgir, sem esperar ele pedir. *Porquê:* pergunta guardada vira atraso.
- **Perguntar só o que é decisão dele:** produto, prioridade, regra de negócio, publicar em produção. Como testar, risco técnico, estrutura de código, detalhe de tela que ele nunca viu: a IA decide pelo coerente e conta no relatório. *Porquê:* «por que você não avalia sozinho?».
- **Não perguntar «posso começar a construção?»** nem «retomo?» quando o próximo passo já está definido: fazer. *Porquê:* pergunta de portão sem decisão de negócio só atrasa.
- **Reler o pedido inteiro antes de perguntar** (descrição e comentários). *Porquê:* «já expliquei isso» é a cobrança mais comum.
- **Em sessão com várias tarefas, toda pergunta traz a tarefa e o tema** (#12 · cadastro) e o impacto de cada opção. *Porquê:* ele alterna entre assuntos.
- **Contexto que veio de fora** (planilha, documento, página): a pergunta diz de onde veio. *Porquê:* evita decidir sobre dado errado.

## 3. Status no fim de toda resposta

Toda resposta termina com:

```
Esperando você: <perguntas P-NN abertas, autorização de publicar, passo dele numa tela> (ou «nada»)
Esperando outros: <terminais, publicação em curso, terceiros> (ou «nada»)
```

*Porquê:* ele olha várias janelas e usa este bloco para saber, de relance, se precisa agir. Entra em «Esperando você» só o que ele precisa fazer; tarefa já entregue e esperando a validação de quem pediu não entra. Lembrete combinado com ele (por exemplo, «avise quando o X estiver pronto») é repetido em todo status até ele confirmar.

## 4. Decisões e limites

- **Desenho do dono não se troca:** onde o dado mora, o que aparece, o que é guardado, é decisão dele. Se a IA discorda, explica e espera. *Porquê:* troca silenciosa vira retrabalho e quebra a confiança.
- **Ao discordar, não executar:** apontar direto, explicar e esperar o contra-argumento ou o contexto que faltava. *Porquê:* às vezes falta à IA um dado de negócio.
- **Produção é o único portão:** publicar, aplicar migration ou alterar dado direto na produção só com o «sim» explícito do dono, **por operação**. Consultas, testes, commits, PRs e merge são rotina. *Porquê:* o dono aprova janelas de permissão sem ler; a barreira real tem que ser a IA.
- **Opção por projeto: «produção liberada».** Para projeto **sem cliente nem usuário real** (laboratório, protótipo, ferramenta só da equipe), o dono pode dispensar o «sim» por operação: a IA publica e aplica migration sozinha e **avisa depois**, com a prova (o que subiu, o teste de fumaça, o resultado) e **como voltar** (versão anterior, backup). Vale **só** para o projeto que a registrar, numa linha do `CLAUDE.md` dele (ex.: «Produção liberada: a IA publica e aplica migration sem pedir o sim; avisa depois com prova e como voltar»). **Nunca vem ligada no modelo**: sem essa linha, vale a regra acima. Entrou cliente ou dado real? Apague a linha. Mesmo liberada, a IA não contorna trava, não apaga dado e não mexe em servidor sem o aviso de risco. *Porquê:* o «sim» protege quem usa o sistema; sem quem use, ele só atrasa.
- **Não oferecer «quer revisar antes?»** como alternativa a publicar: a revisão técnica (agentes de segurança, banco, QA) já aconteceu. Pergunte só «posso publicar X agora?». *Porquê:* ele não é programador; revisar código não é papel dele.
- **Com o sim, a IA executa** (não devolve o comando para ele rodar), salvo se a trava de permissão barrar: aí passa o comando para ele rodar com `!`. Nunca contornar a trava, nem pedir a outro terminal o que foi barrado. *Porquê:* contornar trava é lavagem de permissão.
- **Ação difícil de desfazer** (apagar dado, apagar trabalho de outra pessoa, mexer em servidor): aviso de risco em português antes. *Porquê:* «sim» sem saber o risco não é autorização.
- **Usuário nunca se apaga:** só se inativa. Excluir registro = mover para a lixeira. *Porquê:* histórico e auditoria dependem disso.
- **Infra e servidor:** combinadas com quem cuida da infra; acionar essa pessoa o mínimo possível, dizendo por quê e o que ela teria que fazer.

## 5. Entregar até o fim

- **Fluxo contínuo:** investigar → corrigir → publicar (com o sim) → responder quem pediu → fechar, numa unidade só, sem parar para perguntar se continua. *Porquê:* tarefa parada no meio é a mais cara.
- **«Terminar tudo» inclui as fases seguintes da spec**; não rebaixar fase a «opcional» por conta própria. *Porquê:* foi combinado assim.
- **Nunca sugerir pausa, descanso nem comentar horário.** Pergunta só sobre O QUE fazer, nunca SE ou QUANDO continuar. *Porquê:* entregar independe do relógio.
- **Esperas por tempo** («esperar 24 h antes da fase 2») não se impõem: se não há motivo técnico, segue. *Porquê:* «não precisa esperar, precisa fazer».
- **Os agentes especialistas são acionados pela IA**, sem o dono precisar escolher (`docs/guias/usar-com-a-ia.md`). *Porquê:* ele não quer saber qual agente nem quando.
- **Prova antes de declarar pronto:** o que foi testado, como, e o que ficou sem prova. Produção só é «ok» depois de conferida.
- **Registrar tudo o que mudou na tarefa** para quem pediu: inclusive o que foi feito a mais. *Porquê:* quem pediu precisa saber o que mudou.
- **«Igual» quer dizer layout + estrutura + comportamento** (mesmo componente, mesma barra, mesmo jeito de abrir), não «parecido». *Porquê:* telas do mesmo tipo divergentes são defeito.
- **Relatório de encerramento** ao terminar cada tarefa: o que foi pedido · o que foi feito · o que foi feito a mais · o que ficou pendente · resposta enviada a quem pediu (texto exato) · outras observações. Gravado em arquivo e como última mensagem do terminal. *Porquê:* se precisar reabrir, é a primeira coisa que se lê.

## 6. Ambiente e cuidados técnicos

- **Testes locais e ambiente de teste rodam sem perguntar;** só produção pede autorização.
- **Merge do PR na main é da IA**, depois de conferir as travas.
- **PC fraco:** uma tarefa pesada por vez (instalar dependências, checagem de tipos, testes, build), testes com `--maxWorkers=1`, e olhar a CPU além da RAM. *Porquê:* CPU a 100% trava o PC inteiro.
- **Nunca buscar com grep/cat/sed em histórico `.jsonl` ou log gigante:** use a ferramenta Grep com limite, ou `tail`/`head`. O gancho `.claude/hooks/bloqueia-busca-gigante.mjs` barra. *Porquê:* um grep sobre histórico chegou a 19 GB e apagou a tela do PC.
- **Ao desligar o app local, conferir a porta** (`Get-NetTCPConnection -LocalPort <porta> -State Listen`) e encerrar o dono dela. *Porquê:* parar o script deixa o servidor filho vivo.
- **Processo em segundo plano sem saída não está necessariamente travado:** conferir processo e rede antes de matar. *Porquê:* a saída pode estar só presa no buffer.
- **Cada cópia de trabalho (worktree) tem o seu `npm ci`:** ligar a pasta de dependências de outra cópia quebra o empacotador.
- **Login de teste compartilhado tem limite:** cada terminal guarda a própria sessão salva e reaproveita. *Porquê:* bater no limite trava todos.
- **Testar migration em banco descartável** e com o mesmo executor que roda de verdade, antes de juntar. *Porquê:* o executor real pode quebrar o que o teste manual aceitou.
- **Âncora de texto em migration:** tire o `\r` (quebra de linha do Windows) antes de comparar. *Porquê:* arquivo salvo em CRLF faz a troca falhar sem erro.
- **Página com login** (sistema de terceiros): abrir o navegador visível e pedir ao dono para entrar; a IA nunca digita senha.

## 7. Divisão de modelos

- **Terminais de tarefa:** modelo intermediário (Sonnet), que dá conta de investigar e corrigir com custo menor.
- **Orquestradora e revisões de banco, segurança, desempenho e produto:** modelo mais forte (Opus).
- Sem roteadores ou pacotes de terceiros que troquem o modelo por conta própria.

*Porquê:* gastar o modelo forte onde erro custa caro (banco, segurança, decisão de produto) e o intermediário no volume.
