#!/usr/bin/env node
/**
 * Trava das afirmações do CLAUDE.md: todo caminho citado entre crases (com «/» e começando por uma
 * pasta conhecida) precisa existir. Evita o documento mentir sobre o repositório.
 * Ignora trechos com `{{...}}` (marcadores a preencher) e `*`. Uso: node scripts/guard-claude-md.mjs [--raiz <pasta>]
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const i = process.argv.indexOf('--raiz');
const raiz = i > 0 ? process.argv[i + 1] : process.cwd();
const arq = join(raiz, 'CLAUDE.md');
if (!existsSync(arq)) { console.error('❌ guard-claude-md: CLAUDE.md não existe'); process.exit(1); }

const PASTAS = /^(src|scripts|docs|migrations|infra|\.claude|\.githooks)\//;
const erros = [];
const txt = readFileSync(arq, 'utf8');
const vistos = new Set();
for (const m of txt.matchAll(/`([^`\n]+)`/g)) {
  const c = m[1].trim().replace(/[.,;:]$/, '');
  if (!PASTAS.test(c) || /[{}*<> ]/.test(c) || vistos.has(c)) continue;
  vistos.add(c);
  if (!existsSync(join(raiz, c))) erros.push(`CLAUDE.md cita «${c}», que não existe`);
}
if (erros.length) { console.error('❌ guard-claude-md:\n  ' + erros.join('\n  ')); process.exit(1); }
console.log(`✅ guard-claude-md: ${vistos.size} caminho(s) citado(s), todos existem.`);
