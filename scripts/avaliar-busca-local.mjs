#!/usr/bin/env node
/**
 * avaliar-busca-local.mjs — bancada da busca: prova migrations de busca num Postgres em memória (PGlite) com o
 * catálogo REAL, antes de tocar a produção, e roda a mesma régua de scripts/avaliar-busca.mjs.
 *
 *   node scripts/avaliar-busca-local.mjs migrations/0012_busca_produtos.sql migrations/0013_...sql
 *   node scripts/avaliar-busca-local.mjs --recarregar ...   # baixa o catálogo de novo
 *
 * O catálogo (catalogo_com_ofertas: id, nome, marca, nº de ofertas, menor preço) é baixado do Supabase só lendo e
 * fica em cache no TEMP. As ofertas são simuladas (até 30 por produto) só para o desempate por nº de ofertas.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createClient } from '@supabase/supabase-js';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { fuzzystrmatch } from '@electric-sql/pglite/contrib/fuzzystrmatch';
import { CASOS, TOPO, notaDaBusca } from './lib/casos-busca.mjs';

try { process.loadEnvFile('.env.local'); } catch { /* sem .env.local: vale o ambiente */ }

const args = process.argv.slice(2);
const recarregar = args.includes('--recarregar');
const migrations = args.filter((a) => !a.startsWith('--'));
if (migrations.length === 0) { console.error('Informe as migrations a aplicar (ex.: migrations/0012_busca_produtos.sql).'); process.exit(2); }

const CACHE = join(tmpdir(), 'promos-radar-catalogo-busca.json');
let catalogo;
if (existsSync(CACHE) && !recarregar) {
  catalogo = JSON.parse(readFileSync(CACHE, 'utf8'));
} else {
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  catalogo = [];
  for (let ultimo = 0; ;) {
    const { data, error } = await sb.from('catalogo_com_ofertas').select('id, nome_canonico, marca, num_ofertas, melhor_preco')
      .gt('id', ultimo).order('id').limit(1000);
    if (error) throw new Error(error.message);
    if (data.length === 0) break;
    catalogo.push(...data);
    ultimo = data.at(-1).id;
  }
  writeFileSync(CACHE, JSON.stringify(catalogo));
}

const db = new PGlite({ extensions: { pg_trgm, fuzzystrmatch } });
await db.exec(`CREATE EXTENSION pg_trgm; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
  CREATE TABLE catalogo_produtos (id bigint PRIMARY KEY, nome_canonico text, categoria text, marca text, variante text, ml_thumbnail text);
  CREATE TABLE promocoes (id bigserial, id_catalogo bigint, preco numeric, data_criacao timestamptz DEFAULT now());`);
const texto = (s) => (s == null ? 'null' : `'${String(s).replace(/'/g, "''")}'`);
for (let i = 0; i < catalogo.length; i += 2000) {
  const lote = catalogo.slice(i, i + 2000);
  await db.exec(`INSERT INTO catalogo_produtos (id, nome_canonico, marca) VALUES ${lote.map((p) => `(${p.id}, ${texto(p.nome_canonico)}, ${texto(p.marca)})`).join(',')}`);
  const comOfertas = lote.filter((p) => p.num_ofertas > 0);
  if (comOfertas.length) {
    await db.exec(`INSERT INTO promocoes (id_catalogo, preco)
      SELECT x.id, x.preco FROM (VALUES ${comOfertas.map((p) => `(${p.id}, ${p.melhor_preco ?? 'null'}::numeric, ${Math.min(p.num_ofertas, 30)})`).join(',')}) x(id, preco, n),
      generate_series(1, x.n)`);
  }
}
for (const m of migrations) await db.exec(readFileSync(m, 'utf8'));

const temCorrecao = (await db.query(`SELECT to_regprocedure('palavras_da_busca(text)') IS NOT NULL AS tem`)).rows[0].tem;
let somaPrecisao = 0, primeiroCerto = 0, vazias = 0;
for (const [termo, teste] of CASOS) {
  const t0 = Date.now();
  const { rows } = await db.query(`SELECT nome_canonico FROM buscar_produtos($1, 'relevancia', 0, $2)`, [termo, TOPO]);
  const ms = Date.now() - t0;
  const nomes = rows.map((r) => r.nome_canonico);
  const { certos, precisao, primeiro } = notaDaBusca(nomes, teste);
  somaPrecisao += precisao;
  if (primeiro) primeiroCerto++;
  if (nomes.length === 0) vazias++;
  const corrigida = temCorrecao
    ? (await db.query(`SELECT string_agg(palavra, ' ' ORDER BY ord) AS p FROM palavras_da_busca($1)`, [termo])).rows[0].p
    : null;
  const marca = precisao === 1 ? '✔' : precisao >= 0.6 ? '~' : '✖';
  const nota = corrigida && corrigida !== termo ? `[${corrigida}] ` : '';
  console.log(`${marca} ${termo.padEnd(24)} ${certos}/${TOPO} ${String(ms).padStart(5)}ms  ${nota}${nomes.slice(0, 3).map((n) => n.slice(0, 36)).join(' | ') || '(nenhum resultado)'}`);
}
console.log(`\nNota: ${(100 * somaPrecisao / CASOS.length).toFixed(0)}% dos 5 primeiros certos · 1º certo em ${primeiroCerto}/${CASOS.length} · ${vazias} sem resultado`);
await db.close();
