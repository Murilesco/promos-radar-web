#!/usr/bin/env node
/**
 * Gancho PreToolUse (Edit|Write): AVISA (não bloqueia) ao mexer em arquivo sensível.
 * Aviso vai para a conversa (stderr + exit 0 não interrompe; o texto orienta quem edita).
 * A tabela abaixo é a lista a manter: arquivo/padrão → o que lembrar.
 */
const REGRAS = [
  { re: /(^|\/)migrations\/\d{4}_.*\.sql$/, aviso: 'Migration numerada: se já foi aplicada em algum ambiente, NÃO edite — crie uma nova (anti-padrão: reaplicar migration alterada).' },
  { re: /(^|\/)scripts\/vazamento\/proibidas\.sha256$/, aviso: 'Lista de resumos da trava anti-vazamento: gerada por scripts/vazamento/gerar-resumos.mjs. Não edite à mão.' },
  { re: /(^|\/)scripts\/guard-[^/]+\.mjs$/, aviso: 'Trava: alterou a regra? Atualize também a contraprova em scripts/testing/test-guard-*.mjs.' },
  { re: /(^|\/)\.githooks\//, aviso: 'Ganchos do git: mudança vale para todos os clones. Rode npm run test:guards depois.' },
  { re: /(^|\/)src\/proxy\.ts$/, aviso: 'Filtro de entrada (login e cabeçalhos de identidade): rode npm run build e npm run test:proxy depois.' },
  { re: /(^|\/)\.env(\..*)?$/, aviso: 'Arquivos .env não entram no git. Segredo vai no .env local, nunca em arquivo versionado.' },
];

let bruto = '';
for await (const pedaco of process.stdin) bruto += pedaco;
let caminho = '';
try { const j = JSON.parse(bruto); caminho = String(j?.tool_input?.file_path ?? '').replace(/\\/g, '/'); } catch { process.exit(0); }
for (const r of REGRAS) if (r.re.test(caminho)) process.stderr.write(`⚠ ${r.aviso}\n`);
process.exit(0);
