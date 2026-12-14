#!/usr/bin/env node
/**
 * Gera scripts/vazamento/proibidas.sha256 a partir da lista de termos em texto
 * (que fica FORA do repositório). Só os resumos sha256 são versionados: quem
 * clonar o repositório fica protegido sem conseguir ler as palavras.
 *
 * Uso:  node scripts/vazamento/gerar-resumos.mjs <caminho-da-lista.txt>
 *       (ou defina GUARD_PROIBIDAS)
 * Regra de normalização (igual à do guard): minúsculas, sem acento, palavras
 * (letras/números) separadas por um espaço.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const origem = process.argv[2] || process.env.GUARD_PROIBIDAS;
if (!origem) {
  console.error('Informe o caminho da lista em texto (ou defina GUARD_PROIBIDAS).');
  process.exit(2);
}
const normaliza = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const termos = readFileSync(origem, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
const resumos = new Set();
for (const t of termos) {
  const p = normaliza(t).split(/[^a-z0-9]+/).filter(Boolean);
  if (p.length) resumos.add(createHash('sha256').update(p.join(' ')).digest('hex'));
}
const destino = join(dirname(fileURLToPath(import.meta.url)), 'proibidas.sha256');
writeFileSync(destino, `# Resumos sha256 dos termos proibidos (gerado por gerar-resumos.mjs). Não editar à mão.\n${[...resumos].sort().join('\n')}\n`);
console.log(`${resumos.size} resumo(s) gravado(s) em ${destino}`);
