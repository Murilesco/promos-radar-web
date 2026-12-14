#!/usr/bin/env node
/** Liga os ganchos do git (.githooks) neste clone: pre-commit e pre-push rodam a trava anti-vazamento. */
import { execFileSync } from 'node:child_process';
execFileSync('git', ['config', '--local', 'core.hooksPath', '.githooks'], { stdio: 'inherit' });
console.log('Ganchos ligados (core.hooksPath=.githooks).');
console.log('Informe a lista de termos proibidos (fora do repositório):');
console.log('  git config --local guard.proibidas <caminho-do-arquivo.txt>   (ou variável GUARD_PROIBIDAS)');
