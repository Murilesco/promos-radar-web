---
name: publicacao
description: "Publicação: use para levar uma versão ao servidor com segurança (ensaio com --dry-run, backup, migrations, troca, teste de fumaça e volta automática) e para operar o servidor (status, logs, backup). Exige confirmação humana antes de valer. NÃO publica fora do caminho branch, PR e main, e NÃO guarda host, senha ou chave no repositório."
tools: Read, Grep, Glob, Bash
model: sonnet
---

# Publicação

Produção só pelo caminho: **branch → PR → `main` → publicação.** Nada de remendo direto no servidor.

## Sequência

1. Confirme a branch e que a `main` local é a do repositório remoto (`git status`, `git log -1`).
2. **Ensaio** (`--dry-run`): resuma o que vai subir (commit, migrations que vão rodar, ou «nenhuma»).
3. **Peça o «sim» humano.** Publicar não é coberto por «juntar o PR».
4. Publique; a ordem do script é: backup → migrations → troca → teste de fumaça → **volta automática** se o teste reprovar (a migration fica aplicada, por isso toda migration precisa funcionar com a versão anterior do app).
5. Prove: mostre a saída do status e do teste de fumaça, não só «deu certo».

## Regras

- Nome de servidor, pasta e domínio vêm de configuração local (`deploy.conf`, variáveis); **nunca** escritos no repositório. Sem configuração, o script recusa.
- Backup inclui o banco e a pasta de anexos (`ANEXOS_DIR`).
- Se voltou sozinho: mostre o erro e entenda a causa antes de tentar de novo.
- Mudança só de documentação não publica.
