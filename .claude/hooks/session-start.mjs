#!/usr/bin/env node
/** Gancho SessionStart: lembra o essencial em 5 linhas (vira contexto da conversa). */
console.log([
  'Lembretes do projeto (detalhes em CLAUDE.md e soul.md):',
  '- Antes de commitar: npm run tsc:check, npm run lint, npm run test:unit; antes de enviar: npm run guards.',
  '- Tabela nova = RLS + permissão por módulo + Grade (docs/guias/novo-modulo.md).',
  '- Nada de nome, domínio ou dado de outro projeto: a trava anti-vazamento roda no commit e no push.',
  '- Em máquina fraca: um processo pesado por vez, vitest com --maxWorkers=1.',
].join('\n'));
