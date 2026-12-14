#!/usr/bin/env node
/**
 * Trava de RLS e privilégios: aplica as migrations num Postgres em memória (PGlite) e audita o resultado
 * (scripts/lib/auditar-rls.mjs): RLS ligada em toda tabela de public, nenhuma política aberta (true) para
 * {public}/anon sem justificativa, e anon sem privilégio de tabela.
 * Uso: node scripts/guard-rls.mjs [--raiz <pasta>]
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { auditarRls } from './lib/auditar-rls.mjs';

const i = process.argv.indexOf('--raiz');
const raiz = i > 0 ? process.argv[i + 1] : process.cwd();
const arquivos = readdirSync(join(raiz, 'migrations')).filter((f) => f.endsWith('.sql')).sort();

const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(readFileSync(join(raiz, 'migrations', arquivos[0]), 'utf8'));
// o GoTrue cria auth.users em produção; aqui um de mentira, só para as migrations aplicarem
await db.exec(`CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, raw_user_meta_data jsonb DEFAULT '{}'::jsonb)`);
for (const f of arquivos.slice(1)) await db.exec(readFileSync(join(raiz, 'migrations', f), 'utf8'));

const problemas = await auditarRls(db);
await db.close();
if (problemas.length) { console.error('❌ guard-rls:\n  ' + problemas.join('\n  ')); process.exit(1); }
console.log(`✅ guard-rls: ${arquivos.length} migration(s), RLS e privilégios de anon conferidos.`);
