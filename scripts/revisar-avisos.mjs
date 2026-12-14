#!/usr/bin/env node
/**
 * revisar-avisos.mjs — quais avisos merecem virar trava e quais merecem morrer.
 *
 *   node scripts/revisar-avisos.mjs        # últimos 30 dias
 *   node scripts/revisar-avisos.mjs 90     # janela em dias
 *
 * Lê o registro de disparos dos ganchos (CLAUDE_AVISOS_DIR ou ~/.claude/telemetry/avisos-hooks.jsonl).
 *
 * O CRITÉRIO
 *   dispara MUITO  → candidato a trava. Se a regra é sempre relevante, não é conselho, é requisito.
 *   dispara POUCO  → saudável: avisa no caso raro; é para isso que serve conselho.
 *   NUNCA dispara  → morto. O padrão não casa mais ou a situação sumiu; regra morta dá falsa sensação de cobertura.
 *
 * O QUE NÃO DECIDE: se o aviso mudou o comportamento. Isso é julgamento seu; o script só entrega o dado.
 * Promover a trava exige mais que frequência: exige uma violação real documentada.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const DIAS = Number(process.argv[2]) || 30;
const PASTA = process.env.CLAUDE_AVISOS_DIR || join(homedir(), '.claude', 'telemetry');
const ARQUIVO = join(PASTA, 'avisos-hooks.jsonl');

/** Toda regra que PODE disparar, lida do código dos ganchos (chamadas registrarAviso('gancho', 'regra…')). */
function catalogarRegras() {
  const regras = new Set();
  const dir = '.claude/hooks';
  if (!existsSync(dir)) return regras;
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.mjs'))) {
    const src = readFileSync(join(dir, f), 'utf8');
    for (const m of src.matchAll(/registrarAviso\(\s*'([^']+)'\s*,\s*[`']([^`'$]*)/g)) {
      regras.add(`${m[1]} · ${m[2].replace(/\$\{.*/, '…')}`);
    }
  }
  return regras;
}

if (!existsSync(ARQUIVO)) {
  console.log(`Nenhum registro ainda em ${ARQUIVO}.`);
  console.log('Os ganchos passam a registrar a partir da próxima sessão; volte aqui depois de algumas semanas de uso.');
  process.exit(0);
}

const corte = Date.now() - DIAS * 86400000;
const eventos = readFileSync(ARQUIVO, 'utf8')
  .split('\n').filter(Boolean)
  .map((l) => { try { return JSON.parse(l); } catch { return null; } })
  .filter((e) => e && Date.parse(e.ts) >= corte);

if (eventos.length === 0) {
  console.log(`Nenhum aviso disparou nos últimos ${DIAS} dias.`);
  process.exit(0);
}

const porRegra = new Map();
for (const e of eventos) {
  const chave = `${e.hook} · ${e.regra}`;
  const r = porRegra.get(chave) ?? { n: 0, alvos: new Set() };
  r.n += 1;
  if (e.alvo) r.alvos.add(e.alvo);
  porRegra.set(chave, r);
}

console.log(`# Revisão dos avisos — últimos ${DIAS} dias\n`);
console.log(`${eventos.length} disparos · ${porRegra.size} regras distintas\n`);
for (const [chave, r] of [...porRegra.entries()].sort((a, b) => b[1].n - a[1].n)) {
  const porDia = r.n / DIAS;
  const cand = porDia >= 1;
  console.log(`${cand ? '🔺' : '·'} ${String(r.n).padStart(4)}x  ${chave}`);
  console.log(`       ${porDia.toFixed(1)}/dia · ${r.alvos.size} alvo(s) distinto(s) · ${cand ? 'candidata a trava' : 'saudável'}`);
}

const vistos = new Set([...porRegra.keys()]);
const nunca = [...catalogarRegras()].filter((reg) => ![...vistos].some((k) => k === reg || k.startsWith(reg.replace(/…$/, ''))));
if (nunca.length) {
  console.log('\n💀 Regras que existem e nunca dispararam nesta janela:');
  for (const n of nunca) console.log(`   ${n}`);
  console.log('   Ou o padrão não casa mais, ou a situação sumiu. Apague ou conserte.');
}
console.log('\nComo usar: 🔺 = dispara todo dia. Se for sempre relevante, vire trava (exit 2 ou checagem no commit),');
console.log('mas só com violação real documentada. Regra que nunca dispara: apague ou conserte o padrão.');
