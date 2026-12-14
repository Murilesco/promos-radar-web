#!/usr/bin/env node
/** Prova os ganchos de .claude/hooks: push com vazamento é bloqueado, push limpo passa, aviso aparece. */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const raiz = process.cwd();

let falhas = 0;
const ok = (c, m) => { console.log(`  ${c ? '✅' : '❌'} ${m}`); if (!c) falhas++; };
const roda = (hook, entrada, env = {}) => spawnSync('node', [`.claude/hooks/${hook}`], { input: JSON.stringify(entrada), encoding: 'utf8', env: { ...process.env, ...env } });

console.log('\n▸ bloqueia-push-vazamento');
let r = roda('bloqueia-push-vazamento.mjs', { tool_input: { command: 'npm run lint' } });
ok(r.status === 0, 'comando que não é push passa direto');
r = roda('bloqueia-push-vazamento.mjs', { tool_input: { command: 'git push origin main' } });
ok(r.status === 0, 'git push com repositório limpo passa (trava completa rodou)');
// contraprova: numa pasta onde a trava REPROVA, o gancho precisa bloquear (exit 2)
const tmp = mkdtempSync(join(tmpdir(), 'hook-push-'));
mkdirSync(join(tmp, 'scripts'), { recursive: true });
writeFileSync(join(tmp, 'scripts', 'guard-vazamento.mjs'), "console.log('vazou'); process.exit(1)");
r = spawnSync('node', [join(raiz, '.claude/hooks/bloqueia-push-vazamento.mjs')], { cwd: tmp, input: JSON.stringify({ tool_input: { command: 'git push origin main' } }), encoding: 'utf8' });
ok(r.status === 2 && /BLOQUEADO/.test(r.stderr), 'git push com a trava reprovando é BLOQUEADO (exit 2)');
r = spawnSync('node', [join(raiz, '.claude/hooks/bloqueia-push-vazamento.mjs')], { cwd: tmp, input: JSON.stringify({ tool_input: { command: 'git status' } }), encoding: 'utf8' });
ok(r.status === 0, 'comando que não é push passa mesmo com a trava reprovando');
rmSync(tmp, { recursive: true, force: true });

console.log('\n▸ pre-edit-warn');
r = roda('pre-edit-warn.mjs', { tool_input: { file_path: 'C:\\x\\migrations\\0003_exemplo.sql' } });
ok(r.status === 0 && /Migration numerada/.test(r.stderr), 'editar migration numerada avisa (e não bloqueia)');
r = roda('pre-edit-warn.mjs', { tool_input: { file_path: 'src/lib/log.ts' } });
ok(r.status === 0 && r.stderr === '', 'arquivo comum não gera aviso');

console.log(`\n${'─'.repeat(58)}\n${falhas ? 'FALHOU' : 'OK — ganchos provados.'}`);
process.exit(falhas ? 1 : 0);
