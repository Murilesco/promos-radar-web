#!/usr/bin/env node
/**
 * Cria as personas de desenvolvimento (admin@exemplo.local, usuario@exemplo.local) no banco LOCAL.
 * Requer o ambiente local no ar (docs/guias/banco-local.md), migrations aplicadas e no .env.local:
 * NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, DATABASE_URL, DEV_USER_PASSWORD.
 * RECUSA rodar se a URL não for local (proteção contra semear senha fraca em produção).
 */
import pg from 'pg';

try { process.loadEnvFile('.env.local'); } catch { /* usa o ambiente */ }
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: chave, DATABASE_URL: db, DEV_USER_PASSWORD: senha } = process.env;
if (!url || !chave || !db || !senha) { console.error('Faltam variáveis: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, DATABASE_URL, DEV_USER_PASSWORD'); process.exit(2); }
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(url)) { console.error(`Recusado: ${url} não é um ambiente local.`); process.exit(2); }

const personas = [
  { email: 'admin@exemplo.local', nome: 'Admin Dev', papel: 'admin' },
  { email: 'usuario@exemplo.local', nome: 'Usuário Dev', papel: 'usuario' },
];

const client = new pg.Client({ connectionString: db });
await client.connect();
try {
  for (const p of personas) {
    const r = await fetch(`${url}/auth/v1/admin/users`, {
      method: 'POST',
      headers: { apikey: chave, Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: p.email, password: senha, email_confirm: true, user_metadata: { nome: p.nome } }),
    });
    if (!r.ok && r.status !== 422) { console.error(`Falhou ao criar ${p.email}: HTTP ${r.status}`); process.exit(1); }
    await client.query('UPDATE public.usuarios SET papel = $1 WHERE lower(email) = lower($2)', [p.papel, p.email]);
    console.log(`${p.email} → ${p.papel} (${r.ok ? 'criado' : 'já existia'})`);
  }
} finally {
  await client.end();
}
