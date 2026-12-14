#!/usr/bin/env node
/**
 * Trava das travas: toda `scripts/guard-*.mjs` precisa ter
 *   1. um teste `scripts/testing/test-guard-<nome>.mjs` que use `contraprova(`;
 *   2. um script `test:guard-<nome>` no package.json.
 * Trava sem contraprova pode virar no-op e ficar verde para sempre.
 * Uso: node scripts/guard-travas-testadas.mjs [--raiz <pasta>]
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const i = process.argv.indexOf('--raiz');
const raiz = i > 0 ? process.argv[i + 1] : process.cwd();
const pasta = join(raiz, 'scripts');
const pkgPath = join(raiz, 'package.json');
const scripts = existsSync(pkgPath) ? (JSON.parse(readFileSync(pkgPath, 'utf8')).scripts ?? {}) : {};

const erros = [];
const guards = readdirSync(pasta).filter((n) => /^guard-.+\.mjs$/.test(n));
for (const g of guards) {
  const nome = g.replace(/^guard-/, '').replace(/\.mjs$/, '');
  const teste = join(pasta, 'testing', `test-guard-${nome}.mjs`);
  if (!existsSync(teste)) erros.push(`${g} — falta scripts/testing/test-guard-${nome}.mjs`);
  else if (!/contraprova\(/.test(readFileSync(teste, 'utf8'))) erros.push(`${g} — o teste não usa contraprova()`);
  if (!scripts[`test:guard-${nome}`]) erros.push(`${g} — falta o script «test:guard-${nome}» no package.json`);
}
if (erros.length) { console.error('❌ guard-travas-testadas:\n  ' + erros.join('\n  ')); process.exit(1); }
console.log(`✅ guard-travas-testadas: ${guards.length} trava(s), todas com contraprova.`);
