#!/usr/bin/env node
/**
 * Trava da Lixeira: nenhum código do app pode excluir/restaurar registro por fora das funções do banco
 * (fn_lixeira_enviar / fn_lixeira_restaurar / fn_lixeira_apagar_de_vez). Pega, em src/:
 *   1. `deleted_at` dentro de .update()/.insert()/.upsert();
 *   2. .from('<tabela do catálogo da lixeira>') seguido de .delete().
 * O catálogo vem das migrations (INSERT INTO public.lixeira_catalogo). Uso: node scripts/guard-lixeira.mjs [--raiz <pasta>]
 * Exceção numa linha: comentário `lixeira-ok: motivo`.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const i = process.argv.indexOf('--raiz');
const raiz = i > 0 ? process.argv[i + 1] : process.cwd();

const listar = (dir, saida = []) => {
  if (!existsSync(dir)) return saida;
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) { if (n !== 'node_modules' && n !== '.next') listar(p, saida); }
    else saida.push(p);
  }
  return saida;
};

// catálogo = tabelas inseridas em lixeira_catalogo nas migrations
const catalogo = new Set();
for (const f of listar(join(raiz, 'migrations')).filter((x) => x.endsWith('.sql'))) {
  const sql = readFileSync(f, 'utf8');
  for (const m of sql.matchAll(/INSERT INTO public\.lixeira_catalogo[^;]*?VALUES([^;]*);/gis)) {
    for (const t of m[1].matchAll(/\(\s*'([a-z][a-z0-9_]*)'/g)) catalogo.add(t[1]);
  }
}

const erros = [];
const arquivos = listar(join(raiz, 'src')).filter((f) => /\.(ts|tsx|mjs|js)$/.test(f) && !/\.test\./.test(f));
for (const f of arquivos) {
  const txt = readFileSync(f, 'utf8');
  const linhaDe = (idx) => txt.slice(0, idx).split('\n').length;
  const ignorada = (idx) => (txt.split('\n')[linhaDe(idx) - 1] ?? '').includes('lixeira-ok:');
  for (const m of txt.matchAll(/\.(?:update|insert|upsert)\(\s*[\s\S]{0,300}?\)/g)) {
    if (/\bdeleted_at\b/.test(m[0]) && !ignorada(m.index)) erros.push(`${f}:${linhaDe(m.index)} — deleted_at escrito direto (use fn_lixeira_enviar/restaurar)`);
  }
  for (const t of catalogo) {
    const re = new RegExp(`\\.from\\(\\s*['"\`]${t}['"\`]\\s*\\)(?:(?!\\.from\\(|\\brpc\\()[\\s\\S]){0,120}?\\.delete\\(`, 'g');
    for (const m of txt.matchAll(re)) if (!ignorada(m.index)) erros.push(`${f}:${linhaDe(m.index)} — .delete() direto em «${t}» (está no catálogo da lixeira)`);
  }
}
if (erros.length) {
  console.error('❌ guard-lixeira:\n  ' + erros.join('\n  '));
  process.exit(1);
}
console.log(`✅ guard-lixeira: limpo (${arquivos.length} arquivo(s), ${catalogo.size} tabela(s) no catálogo).`);
