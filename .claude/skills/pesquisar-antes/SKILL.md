---
name: pesquisar-antes
description: "Pesquisa antes de construir: procura no próprio projeto, em bibliotecas prontas (npm/PyPI), em skills e em repositórios do GitHub, compara as opções e decide entre usar pronto, estender, combinar ou construir. Use quando a pessoa digitar /pesquisar-antes, pedir «veja se já existe algo pronto», ou antes de escrever um utilitário, integração ou componente que não seja trivial."
allowed-tools: Bash, PowerShell, Read, Grep, Glob, WebSearch, WebFetch
argument-hint: "[o que precisa ser feito]"
---

# Skill — Pesquisar antes de construir

Objetivo: não reescrever o que já existe e não adotar o que não presta. Código novo só depois de saber o que há pronto.
Adaptada da skill `search-first` do ECC (github.com/affaan-m/ECC, licença MIT) para o jeito deste modelo.

## 1. Dizer o que precisa

Em 2 ou 3 linhas: o que a coisa faz, para quem, e as restrições (linguagem, pilha, roda no navegador ou no servidor,
custo, dado pessoal envolvido). Se a necessidade estiver vaga, isso é pergunta de **produto** para o dono (caixa P-NN);
o resto da pesquisa é decisão técnica da IA.

## 2. Procurar, nesta ordem

1. **No próprio projeto:** `rg` pelo nome da função, do conceito e de sinônimos; os kits `src/components/ds/`, `shared/`, `ui/`;
   `src/lib/`; as dependências que já estão no `package.json` (muitas vezes a biblioteca já instalada resolve).
2. **Bibliotecas prontas:** npm (ou PyPI, em projeto Python). Para cada candidata, veja: última versão e data, downloads
   por semana, issues abertas, licença, tamanho e dependências que ela puxa.
3. **Skills e agentes:** `.claude/skills/`, `.claude/agents/` e as skills disponíveis na sessão.
4. **Repositórios e exemplos:** GitHub (`gh search repos`, `gh search code`) e a documentação oficial da pilha.

Diga quais canais **não** foram consultados e por quê (sem internet, sem `gh` logado etc.). Pesquisa pela metade não vira
«não existe nada».

## 3. Comparar e decidir

Tabela curta com as 2 a 4 melhores opções: o que resolve, manutenção, licença, peso, risco. Depois escolha uma:

| Decisão | Quando |
| --- | --- |
| **Usar pronto** | Resolve o caso inteiro, mantida, licença compatível. |
| **Estender** | Resolve quase tudo: biblioteca + uma camada fina nossa por cima. |
| **Combinar** | Duas ou três peças pequenas fazem melhor que uma grande. |
| **Construir** | Nada serve, ou o que existe é pesado/abandonado para o tamanho do problema. Use o que a pesquisa ensinou. |

Biblioteca nova é dependência para sempre: prefira a que já está instalada e a menor que resolve. Nunca rode instalador
(`npx alguma-coisa setup`, `curl | sh`) de terceiro sem ler o que ele faz; pacote com script automático (hook) ou que
mexe em configuração global é decisão registrada (ADR), não detalhe.

## 4. Relatório (curto)

1. O que foi procurado e onde (incluindo o que ficou de fora). 2. A tabela de opções. 3. A decisão e o motivo em uma
frase. 4. Se a decisão foi técnica e relevante (dependência nova, serviço externo), registre em `docs/decisoes/`.
