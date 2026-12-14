#!/usr/bin/env node
/** Contraprova da trava de RLS, numa cópia temporária das migrations. node scripts/testing/test-guard-rls.mjs */
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contraprova, relatar, rodarGuard } from './lib/contraprova.mjs';

const raizRepo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const guard = join(raizRepo, 'scripts', 'guard-rls.mjs');
const tmp = mkdtempSync(join(tmpdir(), 'guard-rls-'));
cpSync(join(raizRepo, 'migrations'), join(tmp, 'migrations'), { recursive: true });

const arquivo = (nome) => join(tmp, 'migrations', nome);
const planta = (nome, sql) => ({
  quebrar: () => writeFileSync(arquivo(nome), sql),
  restaurar: () => rmSync(arquivo(nome), { force: true }),
});
const tabela = (t, extra) => `CREATE TABLE IF NOT EXISTS public.${t} (id int PRIMARY KEY);\n${extra}\n`;
const rls = (t) => `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;\n`;
const base = { guard, args: ['--raiz', tmp], cwd: raizRepo };
const r = [];
try {
  r.push(contraprova({ ...base, nome: 'tabela sem RLS', ...planta('9001_ruim.sql', tabela('ruim_a', '')) }));
  r.push(contraprova({ ...base, nome: 'política USING (true) para {public}', ...planta('9002_ruim.sql',
    tabela('ruim_b', `${rls('ruim_b')}CREATE POLICY ruim_b_tudo ON public.ruim_b FOR SELECT USING (true);`)) }));
  r.push(contraprova({ ...base, nome: 'WITH CHECK (true) para anon', ...planta('9003_ruim.sql',
    tabela('ruim_c', `${rls('ruim_c')}CREATE POLICY ruim_c_ins ON public.ruim_c FOR INSERT TO anon WITH CHECK (true);`)) }));
  r.push(contraprova({ ...base, nome: 'anon com privilégio de tabela (TRUNCATE)', ...planta('9004_ruim.sql',
    tabela('ruim_d', `${rls('ruim_d')}GRANT TRUNCATE ON public.ruim_d TO anon;`)) }));

  // a exceção documentada NÃO reprova (prova de que a trava não é cega)
  writeFileSync(arquivo('9005_ok.sql'), tabela('ok_e',
    `${rls('ok_e')}CREATE POLICY ok_e_publica ON public.ok_e FOR SELECT TO anon USING (true);\n`
    + "COMMENT ON POLICY ok_e_publica ON public.ok_e IS 'rls-aberta: lista pública de exemplo';"));
  const st = rodarGuard(guard, raizRepo, { args: ['--raiz', tmp] });
  r.push({ nome: 'política aberta COM «rls-aberta: motivo» é aceita', ok: st === 0,
    etapas: [{ passo: 'passa com a justificativa', ok: st === 0, detalhe: `exit ${st}` }] });
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
process.exit(relatar(r));
