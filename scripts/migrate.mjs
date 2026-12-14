#!/usr/bin/env node
/**
 * migrate.mjs — aplica as migrations pendentes (pasta migrations/) no banco de DATABASE_URL.
 *
 *   npm run migrate            # aplica o que falta
 *   npm run migrate:dry        # só lista o que seria aplicado
 *
 * Regras:
 *  · ordem alfabética (0001_…, 0002_…); cada arquivo roda em transação (ou statement a statement se tiver CONCURRENTLY);
 *  · o que foi aplicado fica registrado em public._migrations_aplicadas (nome + sha256);
 *  · NUNCA edite uma migration já aplicada: crie outra (se precisar refazer, use o sufixo _redo). O script avisa se o arquivo mudou;
 *  · arquivo registrado mas sem arquivo na pasta = «órfã» (aviso).
 * DATABASE_URL vem do ambiente ou do .env.local. Cada ambiente tem o seu: confira o alvo antes de aplicar em produção.
 */
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';
import { capturarForense, dividirStatements, nomeValido, planejar, sha256, temConcurrently } from './lib/migration-utils.mjs';

try { process.loadEnvFile('.env.local'); } catch { /* sem .env.local: vale o ambiente do processo */ }

const PASTA = join(process.cwd(), 'migrations');
const TABELA = '_migrations_aplicadas';

const log = (nivel, msg, extra) => console.log(JSON.stringify({ ts: new Date().toISOString(), nivel, msg, ...(extra ? { extra } : {}) }));

async function aplicar(client, nome, sql) {
  const hash = sha256(sql);
  const por = `migrate-${new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())}`;
  const registrar = () =>
    client.query(
      `INSERT INTO public.${TABELA} (filename, sha256, applied_by) VALUES ($1, $2, $3)
       ON CONFLICT (filename) DO UPDATE SET sha256 = EXCLUDED.sha256, applied_at = now()`,
      [nome, hash, por],
    );
  if (temConcurrently(sql)) {
    for (const s of dividirStatements(sql)) await client.query(s);
    await registrar();
    return { nome, sha256: hash, modo: 'sem-transacao' };
  }
  await client.query('BEGIN');
  try {
    await client.query(sql);
    await registrar();
    await client.query('COMMIT');
    return { nome, sha256: hash, modo: 'transacao' };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) { log('erro', 'DATABASE_URL não definida (.env.local ou ambiente)'); process.exit(2); }
  const seco = process.argv.includes('--dry-run');

  const arquivos = (await readdir(PASTA)).filter((f) => f.endsWith('.sql'));
  const invalidos = arquivos.filter((f) => !nomeValido(f));
  if (invalidos.length) { log('erro', 'nome de migration inválido (use 0003_descricao_minuscula.sql)', { invalidos }); process.exit(2); }
  const conteudos = new Map();
  for (const f of arquivos) conteudos.set(f, await readFile(join(PASTA, f), 'utf8'));

  const client = new pg.Client({ connectionString: url });
  client.on('notice', (m) => log('info', 'pg-notice', { mensagem: m.message }));
  await client.connect();
  try {
    await client.query(`CREATE TABLE IF NOT EXISTS public.${TABELA} (
      filename text PRIMARY KEY, sha256 text NOT NULL,
      applied_at timestamptz NOT NULL DEFAULT now(), applied_by text DEFAULT current_user)`);
    const aplicadas = new Map((await client.query(`SELECT filename, sha256 FROM public.${TABELA}`)).rows.map((r) => [r.filename, r.sha256]));
    const plano = planejar(arquivos, aplicadas, (f) => sha256(conteudos.get(f)));

    if (plano.orfas.length) log('aviso', 'migrations registradas sem arquivo na pasta', { arquivos: plano.orfas });
    if (plano.alteradas.length) log('aviso', 'migration editada DEPOIS de aplicada (não será reaplicada): crie uma nova', { arquivos: plano.alteradas });
    if (!plano.pendentes.length) { log('info', 'nada-a-aplicar'); return; }
    log('info', 'pendentes', { arquivos: plano.pendentes });
    if (seco) { log('info', 'dry-run: nada foi aplicado'); return; }

    for (const f of plano.pendentes) {
      try {
        log('info', 'aplicada', await aplicar(client, f, conteudos.get(f)));
      } catch (err) {
        log('erro', 'falhou', { arquivo: f, mensagem: err.message, codigo: err.code, forense: capturarForense(err) });
        throw err;
      }
    }
    // A API (PostgREST) guarda o esquema em memória: avisa para recarregar.
    await client.query("NOTIFY pgrst, 'reload schema'");
    log('info', 'resumo', { aplicadas: plano.pendentes.length });
  } finally {
    await client.end();
  }
}

main().catch((err) => { log('fatal', 'abortado', { mensagem: err.message }); process.exit(1); });
