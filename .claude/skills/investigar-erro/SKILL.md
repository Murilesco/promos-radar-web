---
name: investigar-erro
description: "Investiga um erro, teste que falha ou comportamento estranho: reproduz, levanta hipóteses, testa uma por vez com evidência e só então propõe a correção. Use quando a pessoa digitar /investigar-erro ou descrever algo que quebrou, falhou ou está lento sem causa conhecida."
allowed-tools: Bash, PowerShell, Read, Grep, Glob
argument-hint: "[descrição do erro, mensagem ou arquivo]"
---

# Skill — Investigar erro

Objetivo: achar a **causa**, não calar o sintoma. Sem causa comprovada, não há correção. Se a skill `systematic-debugging` estiver disponível, siga-a junto com esta.

## 1. Reproduzir

- Qual é o comportamento esperado e qual o observado? Mensagem exata, em qual tela, com qual papel de usuário, em qual ambiente (local ou servidor).
- Reproduza com o menor passo possível. Se não reproduz, diga e peça o que falta (captura, hora aproximada); veja os registros (`log`) do período.
- Em teste que falha: rode só aquele arquivo, uma vez, e leia a saída inteira.

## 2. Hipóteses com evidência

Liste de 2 a 4 causas possíveis, da mais provável à menos. Para cada uma, diga **o que provaria ou descartaria**. Teste **uma por vez**, mudando uma coisa só. Anote o resultado, mesmo quando descarta.

Lugares que costumam esconder a causa neste projeto:

- **Permissão:** o papel não tem a ação no módulo (tela some o botão; o banco recusa com erro de política RLS). Confira com `fn_tem_permissao`.
- **Sessão/token:** token expirado ou de usuário bloqueado; cabeçalho de identidade ausente no filtro de entrada (`src/proxy.ts`).
- **Migration:** não aplicada neste banco, aplicada fora de ordem ou editada depois de aplicada.
- **Lixeira:** consulta com chave de serviço sem filtrar `deleted_at`; registro «sumiu» porque está na lixeira.
- **Cache:** React Query com chave errada ou invalidação que não alcança a lista.
- **Ambiente:** `.env` incompleto (nunca leia nem imprima valores; confira só se o nome existe), porta ocupada, memória do PC.

## 3. Causa e correção

- Declare a causa com a evidência que a prova. Se ficou só provável, diga «provável» e o que falta para confirmar.
- **Teste primeiro:** antes de corrigir, escreva o teste que reproduz o erro e rode-o. Ele precisa **falhar pelo motivo
  certo** (a mensagem bate com o erro, não é erro de digitação no próprio teste). Teste que já nasce passando não prova nada.
  Quando não der para automatizar (tela, serviço externo), anote o passo manual exato e o resultado observado.
- Proponha a **menor** correção. Se toca banco, login ou permissão, descreva o risco antes de aplicar.
- Aplique e rode **o mesmo teste**: agora passa. Rode também a suíte (`npm run test:unit`) para ver que nada mais quebrou
  (e a contraprova, se for trava).

## 4. Relatório (curto)

1. O que quebrou (uma frase). 2. Causa e como foi provada. 3. Correção e como foi conferida. 4. O que ficou sem prova ou merece registro em `docs/debito-tecnico.md`.
