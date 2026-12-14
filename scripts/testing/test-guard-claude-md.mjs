#!/usr/bin/env node
/** Contraprova da trava de afirmações do CLAUDE.md. node scripts/testing/test-guard-claude-md.mjs */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contraprova, relatar } from './lib/contraprova.mjs';

const guard = join(dirname(fileURLToPath(import.meta.url)), '..', 'guard-claude-md.mjs');
const tmp = mkdtempSync(join(tmpdir(), 'guard-cmd-'));
mkdirSync(join(tmp, 'src'), { recursive: true });
writeFileSync(join(tmp, 'src', 'real.ts'), '');
const ok = 'Veja `src/real.ts` e `src/{{modulo}}/x.ts`.\n';
writeFileSync(join(tmp, 'CLAUDE.md'), ok);
const base = { guard, args: ['--raiz', tmp], cwd: tmp };
const r = [];
try {
  r.push(contraprova({ ...base, nome: 'CLAUDE.md cita arquivo que não existe',
    quebrar: () => writeFileSync(join(tmp, 'CLAUDE.md'), ok + 'E também `src/fantasma.ts`.\n'),
    restaurar: () => writeFileSync(join(tmp, 'CLAUDE.md'), ok) }));
} finally { rmSync(tmp, { recursive: true, force: true }); }
process.exit(relatar(r));
