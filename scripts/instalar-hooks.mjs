#!/usr/bin/env node
/** Liga os ganchos do git (.githooks) neste clone: pre-commit e pre-push rodam a trava anti-vazamento. */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
// Sem .git não há onde ligar ganchos: `vercel deploy` envia a pasta sem o git e o npm install da Vercel quebrava aqui.
if (!existsSync('.git')) {
  console.log('Sem pasta .git (ex.: build da Vercel): ganchos não ligados.');
  process.exit(0);
}
execFileSync('git', ['config', '--local', 'core.hooksPath', '.githooks'], { stdio: 'inherit' });
console.log('Ganchos ligados (core.hooksPath=.githooks).');
console.log('Informe a lista de termos proibidos (fora do repositório):');
console.log('  git config --local guard.proibidas <caminho-do-arquivo.txt>   (ou variável GUARD_PROIBIDAS)');
