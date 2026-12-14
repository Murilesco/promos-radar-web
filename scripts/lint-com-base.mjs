#!/usr/bin/env node
/**
 * Lint com linha de base — para adotar o modelo num projeto que JÁ tem erros de lint.
 * Grava quantos erros cada arquivo tem hoje (scripts/lint-base.json) e só reprova erro NOVO
 * (arquivo que passou a ter mais erros do que na base). A base só pode diminuir.
 * Projeto novo não precisa disto: use `npm run lint` puro.
 *
 * Uso: node scripts/lint-com-base.mjs            confere contra a base
 *      node scripts/lint-com-base.mjs --gravar   regrava a base (só depois de corrigir erros)
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const raiz = process.cwd();
const arqBase = join(raiz, 'scripts', 'lint-base.json');
const gravar = process.argv.includes('--gravar');

let saida;
try {
  const bin = join(raiz, 'node_modules', 'eslint', 'bin', 'eslint.js');
  saida = execFileSync(process.execPath, [bin, '.', '-f', 'json'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
} catch (e) {
  saida = e.stdout; // eslint sai com código 1 quando há erro; o JSON vem mesmo assim
  if (!saida) { console.error('❌ lint-com-base: o eslint não rodou\n' + (e.stderr ?? e.message)); process.exit(1); }
}

const atual = {};
for (const r of JSON.parse(saida)) {
  if (r.errorCount > 0) atual[relative(raiz, r.filePath).replaceAll('\\', '/')] = r.errorCount;
}
const total = (o) => Object.values(o).reduce((a, b) => a + b, 0);

if (gravar) {
  writeFileSync(arqBase, JSON.stringify(atual, null, 2) + '\n');
  console.log(`✅ base gravada: ${total(atual)} erro(s) em ${Object.keys(atual).length} arquivo(s).`);
  process.exit(0);
}

const base = existsSync(arqBase) ? JSON.parse(readFileSync(arqBase, 'utf8')) : {};
const novos = Object.entries(atual).filter(([f, n]) => n > (base[f] ?? 0));
if (novos.length) {
  console.error('❌ lint: erro novo (a base só pode diminuir):');
  for (const [f, n] of novos) console.error(`  ${f}: ${base[f] ?? 0} → ${n}  (rode: npx eslint ${f})`);
  process.exit(1);
}
const melhorou = total(base) - total(atual);
console.log(`✅ lint: nenhum erro novo (${total(atual)} antigo(s) na base).` + (melhorou > 0 ? ` ${melhorou} a menos — rode com --gravar para travar o ganho.` : ''));
