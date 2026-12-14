#!/usr/bin/env node
/**
 * atualizar-schema.mjs — grava docs/banco/schema.sql: uma "foto" legível do banco (tabelas, colunas,
 * regras de acesso RLS e funções do schema public). Só para consulta/revisão: NÃO é para rodar no banco.
 *   npm run schema:update          # usa DATABASE_URL (.env.local)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const COLUNAS = `
  SELECT t.table_name, c.column_name, c.data_type, c.udt_name, c.is_nullable, c.column_default, c.character_maximum_length
  FROM information_schema.tables t
  JOIN information_schema.columns c ON c.table_schema = t.table_schema AND c.table_name = t.table_name
  WHERE t.table_schema = 'public' AND t.table_type = 'BASE TABLE' AND t.table_name NOT LIKE '\\_%'
  ORDER BY t.table_name, c.ordinal_position`;
const RLS = `SELECT c.relname AS tabela, c.relrowsecurity AS rls FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname NOT LIKE '\\_%' ORDER BY 1`;
const POLITICAS = `SELECT tablename, policyname, cmd, roles, qual, with_check FROM pg_policies WHERE schemaname = 'public' ORDER BY tablename, policyname`;
const FUNCOES = `SELECT p.proname AS nome, pg_get_function_identity_arguments(p.oid) AS args, p.prosecdef AS security_definer
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' ORDER BY 1`;

const tipo = (c) =>
  c.data_type === 'USER-DEFINED' ? c.udt_name
  : c.data_type === 'character varying' ? (c.character_maximum_length ? `varchar(${c.character_maximum_length})` : 'varchar')
  : c.data_type === 'ARRAY' ? `${c.udt_name.replace(/^_/, '')}[]`
  : c.data_type;

/** Monta o texto do schema.sql (função pura, testável). */
export function gerarSchema({ colunas, rls, politicas, funcoes }, { nome = 'Meu App', quando = new Date() } = {}) {
  const tabelas = new Map();
  for (const c of colunas) (tabelas.get(c.table_name) ?? tabelas.set(c.table_name, []).get(c.table_name)).push(c);
  const rlsLigada = new Map(rls.map((r) => [r.tabela, r.rls]));
  let out = `-- ================================================================\n-- ${nome} — foto do banco (schema public)\n-- Gerado em: ${quando.toISOString()}\n-- NÃO EDITAR À MÃO — rode: npm run schema:update\n-- Só para consulta: o que vale são as migrations.\n-- Tabelas: ${tabelas.size}\n-- ================================================================\n\n`;
  for (const [nomeTab, cols] of [...tabelas].sort(([a], [b]) => a.localeCompare(b))) {
    out += `-- ${nomeTab}  (RLS ${rlsLigada.get(nomeTab) ? 'LIGADA' : 'DESLIGADA ⚠'})\nCREATE TABLE ${nomeTab} (\n`;
    out += cols.map((c) => `  ${c.column_name} ${tipo(c)}${c.is_nullable === 'NO' ? ' NOT NULL' : ''}${c.column_default ? ` DEFAULT ${c.column_default}` : ''}`).join(',\n');
    out += '\n);\n\n';
  }
  out += '-- ---- Regras de acesso (RLS) ----\n';
  for (const p of politicas) {
    out += `-- ${p.tablename}.${p.policyname} (${p.cmd}) para ${Array.isArray(p.roles) ? p.roles.join(',') : p.roles}\n`;
    if (p.qual) out += `--   USING (${p.qual})\n`;
    if (p.with_check) out += `--   WITH CHECK (${p.with_check})\n`;
  }
  out += '\n-- ---- Funções ----\n';
  for (const f of funcoes) out += `-- ${f.nome}(${f.args})${f.security_definer ? '  SECURITY DEFINER' : ''}\n`;
  return out;
}

const principal = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (principal) {
  try { process.loadEnvFile('.env.local'); } catch { /* usa o ambiente */ }
  if (!process.env.DATABASE_URL) { console.error('DATABASE_URL não definida (.env.local).'); process.exit(1); }
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const [colunas, rls, politicas, funcoes] = await Promise.all([COLUNAS, RLS, POLITICAS, FUNCOES].map((q) => client.query(q).then((r) => r.rows)));
    mkdirSync('docs/banco', { recursive: true });
    writeFileSync('docs/banco/schema.sql', gerarSchema({ colunas, rls, politicas, funcoes }, { nome: process.env.APP_NOME || 'Meu App' }));
    console.log(`docs/banco/schema.sql gravado (${new Set(colunas.map((c) => c.table_name)).size} tabelas, ${politicas.length} regras RLS, ${funcoes.length} funções).`);
  } finally {
    await client.end();
  }
}
