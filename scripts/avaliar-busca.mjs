#!/usr/bin/env node
/**
 * avaliar-busca.mjs — régua da busca de produtos: roda buscas reais na função buscar_produtos (Supabase) e dá
 * nota para os 5 primeiros resultados de cada uma. Toda mudança na busca passa por aqui antes e depois, para
 * melhorar uma busca sem piorar outra.
 *
 *   node scripts/avaliar-busca.mjs            # tabela + nota geral
 *   node scripts/avaliar-busca.mjs --falhas   # só as buscas abaixo de 100%
 *
 * Só lê. Usa NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY do .env.local.
 * As buscas e a nota ficam em scripts/lib/casos-busca.mjs.
 */
import { createClient } from '@supabase/supabase-js';
import { CASOS, TOPO, notaDaBusca } from './lib/casos-busca.mjs';

try { process.loadEnvFile('.env.local'); } catch { /* sem .env.local: vale o ambiente */ }

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !chave) { console.error('Faltam NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY (.env.local)'); process.exit(2); }
const sb = createClient(url, chave, { auth: { persistSession: false } });
const soFalhas = process.argv.includes('--falhas');

let somaPrecisao = 0, primeiroCerto = 0, vazias = 0;
for (const [termo, teste] of CASOS) {
  const t0 = Date.now();
  const { data, error } = await sb.rpc('buscar_produtos', { p_busca: termo, p_ordem: 'relevancia', p_offset: 0, p_limite: TOPO });
  const ms = Date.now() - t0;
  if (error) { console.log(`✖ ${termo}: ${error.message}`); continue; }
  const nomes = (data ?? []).map((p) => p.nome_canonico);
  const { certos, precisao, primeiro } = notaDaBusca(nomes, teste);
  somaPrecisao += precisao;
  if (primeiro) primeiroCerto++;
  if (nomes.length === 0) vazias++;
  if (soFalhas && precisao === 1) continue;
  const marca = precisao === 1 ? '✔' : precisao >= 0.6 ? '~' : '✖';
  console.log(`${marca} ${termo.padEnd(24)} ${String(certos).padStart(1)}/${TOPO} ${String(ms).padStart(5)}ms  ${nomes.slice(0, 3).map((n) => n.slice(0, 38)).join(' | ') || '(nenhum resultado)'}`);
}
const n = CASOS.length;
console.log(`\nNota: ${(100 * somaPrecisao / n).toFixed(0)}% dos 5 primeiros certos · 1º certo em ${primeiroCerto}/${n} · ${vazias} sem resultado`);
