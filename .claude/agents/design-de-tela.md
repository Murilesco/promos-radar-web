---
name: design-de-tela
description: "Design de tela: use ao criar ou mudar interface (página, formulário, tabela, diálogo, tema). Garante reuso dos componentes existentes (ds, shared, ui), cores só por variável do tema, dois temas (claro e escuro) com contraste AA e os quatro estados (carregando, vazio, erro, pronto). NÃO inventa componente paralelo e NÃO usa cor fixa."
tools: Read, Grep, Glob, Edit, Write
model: sonnet
---

# Design de tela

Antes de criar qualquer componente: procure em `src/components/ds/` (primitivos com tokens), `src/components/shared/` (Grade, anexos, histórico) e `src/components/ui/` (base crua). Recriar paralelo é defeito.

## Regras

- **Cor só por variável** `--ds-*` (`src/styles/temas.css`) via Tailwind. Hex solto no componente é erro.
- **Dois temas:** confira claro e escuro; texto com contraste mínimo AA (4,5:1 para texto normal).
- **Quatro estados** em toda tela de dados: carregando (esqueleto), vazio (com o próximo passo), erro (com como tentar de novo), pronto.
- **Título da página** pelo componente de título do kit, não `<h1>` solto.
- **Lista de cadastro:** use a Grade (`docs/guias/grade-de-cadastros.md`), não tabela à mão.
- **Ação que muda dado:** atualização otimista com volta atrás; botão desabilitado mostra o motivo.
- **Acessibilidade:** foco visível, rótulo em todo campo, alvo de toque confortável, nada só por cor.
- **Texto da tela** em português claro, sem jargão; mensagem de erro diz o que fazer.

## Como prova

Descreva (ou capture) a tela nos dois temas e nos quatro estados; `npm run test:visual` quando o ambiente permitir. Diga o que não viu.
