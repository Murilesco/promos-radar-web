#!/usr/bin/env node
/**
 * Trava do cabeçalho (frontmatter YAML) de agentes e skills do Claude:
 *   .claude/agents/<nome>.md e .claude/skills/<nome>/SKILL.md
 * Confere: cabeçalho abre e fecha com `---`; sem tabulação; cada linha é `chave: valor` (ou continuação indentada / item `- `);
 * texto entre aspas fecha as aspas; `name` e `description` existem, e `name` é igual ao arquivo/pasta;
 * agente tem `tools`. Cabeçalho quebrado faz o agente/skill sumir em silêncio: por isso a trava.
 * Uso: node scripts/guard-frontmatter.mjs [--raiz <pasta>]
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const i = process.argv.indexOf('--raiz');
const raiz = i > 0 ? process.argv[i + 1] : process.cwd();

const alvos = [];
const ag = join(raiz, '.claude', 'agents');
if (existsSync(ag)) for (const n of readdirSync(ag)) if (n.endsWith('.md')) alvos.push({ arq: join(ag, n), nome: n.replace(/\.md$/, ''), tipo: 'agente' });
const sk = join(raiz, '.claude', 'skills');
if (existsSync(sk)) for (const d of readdirSync(sk)) {
  const f = join(sk, d, 'SKILL.md');
  if (statSync(join(sk, d)).isDirectory()) alvos.push({ arq: f, nome: d, tipo: 'skill' });
}

const erros = [];
for (const a of alvos) {
  const rotulo = `${a.tipo} ${a.nome}`;
  if (!existsSync(a.arq)) { erros.push(`${rotulo} — arquivo ${a.arq} não existe`); continue; }
  const linhas = readFileSync(a.arq, 'utf8').replace(/\r/g, '').split('\n');
  if (linhas[0] !== '---') { erros.push(`${rotulo} — não começa com «---»`); continue; }
  const fim = linhas.indexOf('---', 1);
  if (fim < 0) { erros.push(`${rotulo} — cabeçalho não fecha com «---»`); continue; }
  const campos = {};
  for (const [k, l] of linhas.slice(1, fim).entries()) {
    if (l.includes('\t')) { erros.push(`${rotulo} — tabulação no cabeçalho (linha ${k + 2})`); continue; }
    if (l.trim() === '' || /^\s+\S/.test(l) || /^-\s/.test(l)) continue;
    const m = l.match(/^([A-Za-z][\w-]*):\s*(.*)$/);
    if (!m) { erros.push(`${rotulo} — linha ${k + 2} não é «chave: valor»: ${l.slice(0, 40)}`); continue; }
    let v = m[2].trim();
    if (/^["']/.test(v) && !(v.length > 1 && v.endsWith(v[0]) && !(v[0] === '"' && /(^|[^\\])\\$/.test(v.slice(0, -1))))) erros.push(`${rotulo} — aspas não fecham em «${m[1]}»`);
    campos[m[1]] = v.replace(/^["']|["']$/g, '');
  }
  if (!campos.name) erros.push(`${rotulo} — falta «name»`);
  else if (campos.name !== a.nome) erros.push(`${rotulo} — «name: ${campos.name}» diferente do nome do ${a.tipo === 'agente' ? 'arquivo' : 'diretório'}`);
  if (!campos.description) erros.push(`${rotulo} — falta «description»`);
  if (a.tipo === 'agente' && !('tools' in campos)) erros.push(`${rotulo} — falta «tools»`);
}
if (erros.length) { console.error('❌ guard-frontmatter:\n  ' + erros.join('\n  ')); process.exit(1); }
console.log(`✅ guard-frontmatter: ${alvos.length} agente(s)/skill(s) com cabeçalho válido.`);
