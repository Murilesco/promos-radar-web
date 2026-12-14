#!/usr/bin/env node
/** Contraprova da trava de cabeçalho dos agentes/skills. node scripts/testing/test-guard-frontmatter.mjs */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contraprova, relatar } from './lib/contraprova.mjs';

const guard = join(dirname(fileURLToPath(import.meta.url)), '..', 'guard-frontmatter.mjs');
const tmp = mkdtempSync(join(tmpdir(), 'guard-fm-'));
const ag = join(tmp, '.claude', 'agents');
const sk = join(tmp, '.claude', 'skills', 'minha');
mkdirSync(ag, { recursive: true }); mkdirSync(sk, { recursive: true });
const bom = '---\nname: x\ndescription: "faz isso"\ntools: Read, Grep\n---\n# x\n';
writeFileSync(join(ag, 'x.md'), bom);
writeFileSync(join(sk, 'SKILL.md'), '---\nname: minha\ndescription: faz aquilo\n---\n# s\n');
const troca = (arq, ruim, bom0) => ({ quebrar: () => writeFileSync(arq, ruim), restaurar: () => writeFileSync(arq, bom0) });
const base = { guard, args: ['--raiz', tmp], cwd: tmp };
const r = [];
try {
  r.push(contraprova({ ...base, nome: 'cabeçalho do agente sem fechar', ...troca(join(ag, 'x.md'), '---\nname: x\ndescription: a\ntools: Read\n# x\n', bom) }));
  r.push(contraprova({ ...base, nome: 'aspas sem fechar na descrição', ...troca(join(ag, 'x.md'), '---\nname: x\ndescription: "abre e não fecha\ntools: Read\n---\n', bom) }));
  r.push(contraprova({ ...base, nome: 'name diferente do arquivo', ...troca(join(ag, 'x.md'), '---\nname: outro\ndescription: a\ntools: Read\n---\n', bom) }));
  r.push(contraprova({ ...base, nome: 'agente sem tools', ...troca(join(ag, 'x.md'), '---\nname: x\ndescription: a\n---\n', bom) }));
  const skBom = '---\nname: minha\ndescription: faz aquilo\n---\n# s\n';
  r.push(contraprova({ ...base, nome: 'skill sem description', ...troca(join(sk, 'SKILL.md'), '---\nname: minha\n---\n', skBom) }));
} finally { rmSync(tmp, { recursive: true, force: true }); }
process.exit(relatar(r));
