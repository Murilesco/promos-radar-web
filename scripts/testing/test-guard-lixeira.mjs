#!/usr/bin/env node
/** Contraprova da trava da Lixeira, numa pasta temporária. node scripts/testing/test-guard-lixeira.mjs */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contraprova, relatar } from './lib/contraprova.mjs';

const guard = join(dirname(fileURLToPath(import.meta.url)), '..', 'guard-lixeira.mjs');
const tmp = mkdtempSync(join(tmpdir(), 'guard-lixeira-'));
mkdirSync(join(tmp, 'migrations'), { recursive: true });
mkdirSync(join(tmp, 'src'), { recursive: true });
writeFileSync(join(tmp, 'migrations', '0001.sql'), "INSERT INTO public.lixeira_catalogo (tabela, modulo, rotulo) VALUES ('itens', 'cadastros', 'Itens'), ('pedidos', 'vendas', 'Pedidos');\n");
writeFileSync(join(tmp, 'src', 'ok.ts'), "await sb.from('itens').update({ nome: 'x' }).eq('id', 1)\nawait sb.rpc('fn_lixeira_enviar', {})\nawait sb.from('outra').delete().eq('id', 1)\n");
const planta = (nome, txt) => ({ quebrar: () => writeFileSync(join(tmp, 'src', nome), txt), restaurar: () => rmSync(join(tmp, 'src', nome), { force: true }) });
const base = { guard, args: ['--raiz', tmp], cwd: tmp };
const r = [];
try {
  r.push(contraprova({ ...base, nome: 'deleted_at escrito direto num update', ...planta('ruim1.ts', "await sb.from('itens').update({ deleted_at: new Date() }).eq('id', 1)\n") }));
  r.push(contraprova({ ...base, nome: '.delete() direto em tabela do catálogo (2ª tabela)', ...planta('ruim2.ts', "await sb\n  .from('pedidos')\n  .delete()\n  .eq('id', 1)\n") }));
  r.push(contraprova({ ...base, nome: 'deleted_at nulo no update (restaurar por fora)', ...planta('ruim3.tsx', "supabase.from('itens').update({\n  deleted_at: null,\n})\n") }));
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
process.exit(relatar(r));
