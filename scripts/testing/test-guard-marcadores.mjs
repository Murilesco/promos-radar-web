#!/usr/bin/env node
/** Contraprova da trava dos marcadores, numa pasta temporária. node scripts/testing/test-guard-marcadores.mjs */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contraprova, relatar, rodarGuard } from './lib/contraprova.mjs';

const guard = join(dirname(fileURLToPath(import.meta.url)), '..', 'guard-marcadores.mjs');
const tmp = mkdtempSync(join(tmpdir(), 'guard-marcadores-'));
const config = (slug) => `export const appConfig = {\n  slug: process.env.APP_SLUG || '${slug}',\n}\n`;
const limpo = 'Projeto da padaria. Preencha os campos `{{ }}` só se faltar algo.\n';
const grava = (nome, txt) => writeFileSync(join(tmp, nome), txt);
const monta = (slug) => {
  grava('app.config.ts', config(slug));
  for (const n of ['CLAUDE.md', 'soul.md', 'README.md']) grava(n, limpo);
};
const base = { guard, args: ['--raiz', tmp], cwd: tmp };
const r = [];
try {
  monta('minha-padaria');
  r.push(contraprova({ ...base, nome: 'marcador {{NOME}} sobrando em CLAUDE.md (projeto iniciado)',
    quebrar: () => grava('CLAUDE.md', '# {{APP_NOME}}\n'), restaurar: () => grava('CLAUDE.md', limpo) }));
  r.push(contraprova({ ...base, nome: 'marcador sobrando em soul.md (projeto iniciado)',
    quebrar: () => grava('soul.md', 'Régua: {{QUEM_USA}}\n'), restaurar: () => grava('soul.md', limpo) }));

  // no modelo puro (slug padrão) a trava fica desligada, mesmo com marcador
  monta('meu-app');
  grava('CLAUDE.md', '# {{APP_NOME}}\n');
  const st = rodarGuard(guard, tmp, { args: ['--raiz', tmp] });
  r.push({ nome: 'modelo puro (slug padrão) não é cobrado', ok: st === 0,
    etapas: [{ passo: 'passa com marcador, porque o projeto não foi iniciado', ok: st === 0, detalhe: `exit ${st}` }] });
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
process.exit(relatar(r));
