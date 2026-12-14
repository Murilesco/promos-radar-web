#!/usr/bin/env node
/**
 * Gancho PreToolUse (Bash): antes de qualquer `git push`, roda a trava anti-vazamento completa
 * (arquivos + histórico). Se reprovar, sai com código 2 e o envio NÃO acontece.
 * Entrada: JSON do Claude Code na stdin ({ tool_input: { command } }).
 */
import { spawnSync } from 'node:child_process';

let bruto = '';
for await (const pedaco of process.stdin) bruto += pedaco;
let comando = '';
try { comando = JSON.parse(bruto)?.tool_input?.command ?? ''; } catch { process.exit(0); }

if (!/\bgit\s+(?:-[^\s]+\s+)*push\b/.test(comando)) process.exit(0);

const r = spawnSync('node', ['scripts/guard-vazamento.mjs', '--tudo', '--historico'], { encoding: 'utf8' });
if (r.status === 0) process.exit(0);
process.stderr.write(`Envio BLOQUEADO pela trava anti-vazamento:\n${r.stdout}${r.stderr}\nCorrija e tente de novo.\n`);
process.exit(2);
