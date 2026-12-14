#!/usr/bin/env node
/**
 * Trava de componentes canônicos: o app usa o kit (`src/components/ui` e `ds`), não reinventa nem fura.
 *   1. `@radix-ui/*` só pode ser importado dentro de src/components/ui/ (o resto usa o wrapper).
 *   2. `console.log/info/warn/error/debug` não existe em src/ (use `log` de src/lib/log.ts).
 * Exceção numa linha: comentário `componentes-ok: motivo`. Uso: node scripts/guard-componentes.mjs [--raiz <pasta>]
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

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

const erros = [];
const arquivos = listar(join(raiz, 'src')).filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\./.test(f));
for (const f of arquivos) {
  const rel = relative(raiz, f).split(sep).join('/');
  const dentroDoKit = rel.startsWith('src/components/ui/');
  const ehLog = rel === 'src/lib/log.ts';
  const linhas = readFileSync(f, 'utf8').split('\n');
  linhas.forEach((l, n) => {
    if (l.includes('componentes-ok:')) return;
    if (!dentroDoKit && /from\s+['"]@radix-ui\//.test(l)) erros.push(`${rel}:${n + 1} — @radix-ui fora de components/ui (use o componente do kit)`);
    if (!ehLog && /\bconsole\.(log|info|warn|error|debug)\(/.test(l)) erros.push(`${rel}:${n + 1} — console.* (use log de src/lib/log.ts)`);
  });
}
if (erros.length) { console.error('❌ guard-componentes:\n  ' + erros.join('\n  ')); process.exit(1); }
console.log(`✅ guard-componentes: limpo (${arquivos.length} arquivo(s)).`);
