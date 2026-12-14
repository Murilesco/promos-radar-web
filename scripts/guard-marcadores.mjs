#!/usr/bin/env node
/**
 * Trava dos marcadores: depois que o projeto foi iniciado, não pode sobrar marcador `{{NOME}}` em
 * CLAUDE.md, soul.md, app.config.ts e README.md.
 * «Iniciado» = o slug padrão de app.config.ts (o texto depois do `||`) deixou de ser «meu-app».
 * No modelo puro (slug padrão) a trava fica desligada.
 * Só conta marcador em MAIÚSCULAS (`{{APP_NOME}}`); a explicação «preencha os campos `{{ }}`» não conta.
 * Uso: node scripts/guard-marcadores.mjs [--raiz <pasta>]
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const SLUG_PADRAO = 'meu-app';
const ARQUIVOS = ['CLAUDE.md', 'soul.md', 'app.config.ts', 'README.md'];

const i = process.argv.indexOf('--raiz');
const raiz = i > 0 ? process.argv[i + 1] : process.cwd();

const config = existsSync(join(raiz, 'app.config.ts')) ? readFileSync(join(raiz, 'app.config.ts'), 'utf8') : '';
const slug = /slug:[^\n]*\|\|\s*['"]([^'"]*)['"]/.exec(config)?.[1];
if (slug === undefined || slug === SLUG_PADRAO) {
  console.log('✅ guard-marcadores: projeto ainda não iniciado (slug padrão em app.config.ts); trava desligada.');
  process.exit(0);
}

const erros = [];
for (const nome of ARQUIVOS) {
  const f = join(raiz, nome);
  if (!existsSync(f)) continue;
  readFileSync(f, 'utf8').split('\n').forEach((linha, n) => {
    for (const m of linha.matchAll(/\{\{[A-Z][A-Z0-9_]*\}\}/g)) erros.push(`${nome}:${n + 1} — marcador ${m[0]} ainda não foi preenchido`);
  });
}
if (erros.length) { console.error('❌ guard-marcadores:\n  ' + erros.join('\n  ')); process.exit(1); }
console.log(`✅ guard-marcadores: projeto «${slug}», nenhum marcador sobrando.`);
