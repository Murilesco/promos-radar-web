#!/usr/bin/env node
/** Contraprova da «trava das travas». node scripts/testing/test-guard-travas-testadas.mjs */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contraprova, relatar } from './lib/contraprova.mjs';

const guard = join(dirname(fileURLToPath(import.meta.url)), '..', 'guard-travas-testadas.mjs');
const tmp = mkdtempSync(join(tmpdir(), 'guard-travas-'));
mkdirSync(join(tmp, 'scripts', 'testing'), { recursive: true });
writeFileSync(join(tmp, 'package.json'), JSON.stringify({ scripts: { 'test:guard-a': 'node x' } }));
writeFileSync(join(tmp, 'scripts', 'guard-a.mjs'), '');
writeFileSync(join(tmp, 'scripts', 'testing', 'test-guard-a.mjs'), 'contraprova({})');
const base = { guard, args: ['--raiz', tmp], cwd: tmp };
const r = [];
try {
  r.push(contraprova({ ...base, nome: 'trava nova sem teste',
    quebrar: () => writeFileSync(join(tmp, 'scripts', 'guard-b.mjs'), ''),
    restaurar: () => rmSync(join(tmp, 'scripts', 'guard-b.mjs'), { force: true }) }));
  r.push(contraprova({ ...base, nome: 'teste que não usa contraprova()',
    quebrar: () => writeFileSync(join(tmp, 'scripts', 'testing', 'test-guard-a.mjs'), '// só passa'),
    restaurar: () => writeFileSync(join(tmp, 'scripts', 'testing', 'test-guard-a.mjs'), 'contraprova({})') }));
} finally { rmSync(tmp, { recursive: true, force: true }); }
process.exit(relatar(r));
