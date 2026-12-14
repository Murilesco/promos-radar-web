---
name: fechar
description: "Fecha um pull request: confere, junta na main (merge) e, se a mudança afeta o app, publica pelo caminho oficial com ensaio e confirmação. Use quando a pessoa digitar /fechar (com ou sem número do PR) ou pedir: fecha o PR, junta e publica, encerra a PR."
allowed-tools: Bash, PowerShell, Read, Grep, Glob
argument-hint: "[número do PR] [--sem-publicar]"
---

# Skill — Fechar PR (conferir, juntar, publicar)

> **Digitar `/fechar` é a aprovação para JUNTAR (merge).** Publicar em produção **não** está aprovado por isso:
> mostre o ensaio (`--dry-run`) e peça um «sim» na conversa. Exceção: a pessoa escreveu na mesma mensagem que pode publicar.
> Fale em português claro, termo técnico entre parênteses (`soul.md`).

## 1. Qual PR

- Com número → esse. Sem número → o PR aberto da branch atual (`gh pr view --json number`); se não houver, liste os abertos (`gh pr list --state open`) e pergunte qual.
- Mostre em 3 linhas: título, arquivos alterados e se há conflito (`gh pr view <N> --json title,files,mergeable,state`). Conflito → pare e explique; não resolva sem combinar.

## 2. Conferir

Classifique pelos arquivos do PR:

- **Só documentação e configuração da IA** (tudo em `docs/`, `.claude/`, `*.md`) → pule as checagens pesadas e **não publique**.
- **Qualquer outra coisa** → rode na branch do PR, em pasta de trabalho separada (worktree), sem trocar a branch da pasta principal:
  `npm run tsc:check`, `npm run lint`, `npm run test:unit`, `npm run guards`. Vermelho → pare e mostre o erro.
  Se o PR tem `migrations/`, avise: a migration roda no banco e precisa funcionar com a versão anterior do app.
- Em PC fraco: um comando pesado por vez.

## 3. Juntar (merge)

```bash
gh pr merge <N> --merge --delete-branch
```

Depois do merge, saia da worktree do PR (se foi aberta nesta sessão) e atualize a `main` local (`git pull --ff-only`).

## 4. Publicar (só se o PR mexe no app e não foi pedido `--sem-publicar`)

1. Confirme que a pasta principal está na `main`, igual ao remoto, e sem alteração solta. Se não estiver, **pare**: pode haver outra sessão usando a pasta. Diga isso e ofereça publicar depois.
2. Rode o **ensaio** do script de publicação do projeto (`--dry-run`; veja `docs/guias/` do seu projeto) e resuma: commit que vai subir, migrations que vão rodar (ou «nenhuma»).
3. Peça o «sim» (salvo a exceção do topo).
4. Publique. O script faz backup, migrations, troca, teste de fumaça e **volta sozinho** se o teste reprovar (a migration fica). Se voltou: mostre o erro; não tente de novo sem entender a causa.
5. Se o projeto ainda não tem script de publicação configurado, diga isso e pare no passo 3 do «Juntar».

## 5. Relatório (curto)

- PR juntado (link) e conferências que rodaram (ou «só documentação, sem checagem»).
- Publicado: versão, migrations aplicadas e teste de fumaça, **com a saída como prova**. Ou: «não publicado, só documentação».
- Pendências (worktree mantida, foto do banco para atualizar, etc.).
