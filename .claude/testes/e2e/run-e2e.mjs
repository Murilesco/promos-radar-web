#!/usr/bin/env node
/**
 * Executor e2e (HTTP, sem navegador): roda cada `cenarios/*.mjs` contra um app já no ar.
 *   BASE_URL=http://localhost:3000 node .claude/testes/e2e/run-e2e.mjs [filtro]
 * Cada cenário exporta `{ nome, precisa?: string[], rodar(ctx) }`:
 *   precisa — variáveis de ambiente exigidas; sem elas o cenário é PULADO (e dito em voz alta, não some).
 *   ctx     — { base, ok(cond, msg), pedir(caminho, init) }
 * Código de saída 1 se algum cenário falhar. Cenário novo = arquivo novo; o executor não muda.
 */
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const base = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const filtro = process.argv[2];
const pasta = join(dirname(fileURLToPath(import.meta.url)), 'cenarios');

let falhas = 0;
let pulados = 0;
let rodados = 0;
const ctxDe = () => ({
  base,
  ok: (cond, msg) => { console.log(`  ${cond ? '✅' : '❌'} ${msg}`); if (!cond) falhas++; },
  pedir: (caminho, init = {}) => fetch(base + caminho, { redirect: 'manual', ...init }),
});

try { await fetch(base, { redirect: 'manual' }); } catch {
  console.error(`❌ Não consegui falar com ${base}. Suba o app antes (npm run dev ou npm start).`);
  process.exit(1);
}

for (const arq of readdirSync(pasta).filter((n) => n.endsWith('.mjs') && (!filtro || n.includes(filtro))).sort()) {
  const c = (await import(pathToFileURL(join(pasta, arq)).href)).default;
  const faltam = (c.precisa ?? []).filter((v) => !process.env[v]);
  console.log(`\n▸ ${c.nome}`);
  if (faltam.length) { console.log(`  ⏭  PULADO — defina: ${faltam.join(', ')}`); pulados++; continue; }
  rodados++;
  try { await c.rodar(ctxDe()); } catch (e) { console.log(`  ❌ estourou: ${e instanceof Error ? e.message : e}`); falhas++; }
}
console.log(`\n${'─'.repeat(58)}\n${falhas ? 'FALHOU' : 'OK'} — ${rodados} cenário(s) rodados, ${pulados} pulado(s), ${falhas} falha(s).`);
process.exit(falhas ? 1 : 0);
