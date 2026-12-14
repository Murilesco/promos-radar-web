#!/usr/bin/env node
/** Contraprova da trava de componentes. node scripts/testing/test-guard-componentes.mjs */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contraprova, relatar } from './lib/contraprova.mjs';

const guard = join(dirname(fileURLToPath(import.meta.url)), '..', 'guard-componentes.mjs');
const tmp = mkdtempSync(join(tmpdir(), 'guard-comp-'));
mkdirSync(join(tmp, 'src', 'components', 'ui'), { recursive: true });
mkdirSync(join(tmp, 'src', 'lib'), { recursive: true });
writeFileSync(join(tmp, 'src', 'components', 'ui', 'x.tsx'), "import * as D from '@radix-ui/react-dialog'\n");
writeFileSync(join(tmp, 'src', 'lib', 'log.ts'), "console.error('ok aqui')\n");
const planta = (nome, txt) => ({ quebrar: () => writeFileSync(join(tmp, 'src', nome), txt), restaurar: () => rmSync(join(tmp, 'src', nome), { force: true }) });
const base = { guard, args: ['--raiz', tmp], cwd: tmp };
const r = [];
try {
  r.push(contraprova({ ...base, nome: '@radix-ui importado fora do kit', ...planta('a.tsx', "import * as D from '@radix-ui/react-dialog'\n") }));
  r.push(contraprova({ ...base, nome: 'console.log no app', ...planta('b.ts', "console.log('oi')\n") }));
} finally { rmSync(tmp, { recursive: true, force: true }); }
process.exit(relatar(r));
