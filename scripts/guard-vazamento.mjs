#!/usr/bin/env node
/**
 * guard-vazamento.mjs — trava anti-vazamento (impede que termos de outro projeto,
 * dados pessoais ou segredos entrem no repositório).
 *
 * O QUE VARRE
 *   · conteúdo dos arquivos (linha a linha);
 *   · nomes de arquivos e pastas;
 *   · autor/committer e mensagem dos commits (com --historico) e a identidade
 *     que vai assinar o commit atual;
 *   · conteúdo de binários (PNG, PDF…) só com --binarios.
 *
 * DUAS FONTES DE TERMOS PROIBIDOS (as palavras em si NUNCA ficam no repositório)
 *   A) lista em texto, FORA do repositório, um termo por linha. Caminho, em ordem:
 *        1. variável de ambiente GUARD_PROIBIDAS
 *        2. `git config --local guard.proibidas` (fica em .git/config, não é versionado)
 *        3. ~/.config/modelo-app/proibidas.txt
 *   B) resumos sha256 (scripts/vazamento/proibidas.sha256, versionado, ou o caminho
 *      em GUARD_HASHES). Quem clonar o repositório sem a lista em texto continua
 *      protegido, sem conseguir ler as palavras. Gerado por scripts/vazamento/gerar-resumos.mjs.
 *   Sem nenhuma das duas fontes a trava REPROVA («lista ausente»): nunca passa em silêncio.
 *   Com GUARD_EXIGIR_LISTA=1, a lista em texto (A) passa a ser obrigatória.
 *   Com scripts/vazamento/historico-desde (hash do commit de adoção), --historico varre só os commits posteriores.
 *
 * PADRÕES GENÉRICOS (sempre ligados): e-mail fora da lista de permitidos, domínio .com.br,
 * IP de rede privada, CPF/CNPJ formatados, token JWT, chave privada, chaves sk-/ghp_/xox.
 *
 * EXCEÇÃO: só por linha, com o marcador «vazamento-ok» seguido de dois-pontos e do motivo, na própria linha.
 * Todas as exceções são listadas na saída.
 *
 * USO
 *   node scripts/guard-vazamento.mjs                 # arquivos do commit (staged) — pre-commit
 *   node scripts/guard-vazamento.mjs --tudo          # todos os arquivos do repositório
 *   node scripts/guard-vazamento.mjs --tudo --historico --binarios   # antes de compartilhar
 *   exit 0 = limpo · exit 1 = vazamento (ou lista ausente) · exit 2 = erro de uso
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const args = new Set(process.argv.slice(2));
const MODO_TUDO = args.has('--tudo');
const HISTORICO = args.has('--historico');
const BINARIOS = args.has('--binarios');
const MARCADOR = ['vazamento', 'ok:'].join('-');
const MAX_BYTES = 20 * 1024 * 1024;
const MAX_NGRAMA = 6;

const git = (argv, opts = {}) =>
  execFileSync('git', argv, { maxBuffer: 1024 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'], ...opts });

const normaliza = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const sha = (s) => createHash('sha256').update(s).digest('hex');
const mascara = (s) => (s.length <= 2 ? '**' : `${s[0]}${'*'.repeat(Math.min(s.length - 1, 8))}`);

let raiz;
try {
  raiz = git(['rev-parse', '--show-toplevel']).toString().trim();
} catch {
  console.error('guard-vazamento: não é um repositório git.');
  process.exit(2);
}

// ── Fonte A: lista em texto fora do repositório ─────────────────────────────
function caminhoListaTexto() {
  if (process.env.GUARD_PROIBIDAS) return process.env.GUARD_PROIBIDAS;
  try {
    const c = git(['config', '--local', '--get', 'guard.proibidas'], { cwd: raiz }).toString().trim();
    if (c) return c;
  } catch { /* sem config local */ }
  return join(homedir(), '.config', 'modelo-app', 'proibidas.txt');
}
const linhasUteis = (txt) =>
  txt.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));

const caminhoTexto = caminhoListaTexto();
const termosTexto = existsSync(caminhoTexto)
  ? linhasUteis(readFileSync(caminhoTexto, 'utf8')).map(normaliza)
  : null;

// ── Fonte B: resumos sha256 (versionados) ───────────────────────────────────
const caminhoHashes = process.env.GUARD_HASHES || join(raiz, 'scripts', 'vazamento', 'proibidas.sha256');
const hashes = existsSync(caminhoHashes)
  ? new Set(linhasUteis(readFileSync(caminhoHashes, 'utf8')).map((l) => l.toLowerCase()))
  : null;

const falhaConfig = [];
if (process.env.GUARD_EXIGIR_LISTA === '1' && !termosTexto) {
  falhaConfig.push('lista em texto ausente e GUARD_EXIGIR_LISTA=1');
}
if (!termosTexto && !(hashes && hashes.size)) {
  falhaConfig.push('lista ausente: nem a lista em texto nem os resumos sha256 foram encontrados');
}
if (termosTexto && termosTexto.length === 0) falhaConfig.push('lista em texto está vazia');
if (falhaConfig.length) {
  console.error('❌ guard-vazamento: configuração inválida — a trava não pode passar em silêncio.');
  for (const f of falhaConfig) console.error(`   · ${f}`);
  console.error('   Defina GUARD_PROIBIDAS (ou `git config --local guard.proibidas <caminho>`).');
  process.exit(1);
}
const avisosConfig = [];
if (!termosTexto) avisosConfig.push('só os resumos sha256 estão ativos (lista em texto não encontrada).');

// ── Regras ──────────────────────────────────────────────────────────────────
const EMAIL = /[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)/g;
const DOMINIO_OK = /(^|\.)(exemplo\.com|example\.com|example\.org|users\.noreply\.github\.com|anthropic\.com)$|\.(test|local|invalid|example)$/i;

const REGRAS = [
  { nome: 'domínio .com.br', re: /\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.com\.br\b/i },
  { nome: 'IP de rede privada', re: /(?<![\d.])(?:192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(?![\d.])/ },
  { nome: 'CPF', re: /(?<!\d)\d{3}\.\d{3}\.\d{3}-\d{2}(?!\d)/ },
  { nome: 'CNPJ', re: /(?<!\d)\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}(?!\d)/ },
  { nome: 'token JWT', re: /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/ },
  { nome: 'chave privada', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { nome: 'chave de API (sk-/ghp_/xox)', re: /\b(?:sk-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{30,}|xox[abprs]-[A-Za-z0-9-]{10,})/ },
];

const AVISOS = [
  { nome: 'citação de chamado/SPEC', re: /\bSPEC-\d|(?:^|\s)#\d{3,4}\b/ },
  { nome: 'palavra de domínio de outro projeto', re: /\b(?:consultor(?:es|a)?|POD|ERP|Jira)\b/ },
];

const achados = [];
const avisos = [];
const excecoes = [];

function testaTermos(linhaNorm) {
  const hits = [];
  if (termosTexto) {
    for (const t of termosTexto) if (t && linhaNorm.includes(t)) hits.push(t);
  }
  if (hashes && hashes.size) {
    const tk = linhaNorm.split(/[^a-z0-9]+/).filter(Boolean);
    for (let i = 0; i < tk.length; i++) {
      let acc = '';
      for (let n = 0; n < MAX_NGRAMA && i + n < tk.length; n++) {
        acc = n === 0 ? tk[i] : `${acc} ${tk[i + n]}`;
        if (hashes.has(sha(acc))) hits.push(acc);
      }
    }
  }
  return hits;
}

/** Varre um texto linha a linha. `onde` identifica o arquivo (ou o commit). */
function varreTexto(onde, texto, { comRegrasDeArquivo = true } = {}) {
  const linhas = texto.split(/\r?\n/);
  for (let i = 0; i < linhas.length; i++) {
    const linha = linhas[i];
    if (!linha) continue;
    const posMarcador = linha.indexOf(MARCADOR);
    if (posMarcador >= 0) {
      const motivo = linha.slice(posMarcador + MARCADOR.length).replace(/-->.*$/, '').trim();
      if (motivo) {
        excecoes.push(`${onde}:${i + 1} — ${motivo}`);
        continue;
      }
    }
    const norm = normaliza(linha);
    const termos = new Set(testaTermos(norm));
    for (const t of termos) achados.push(`${onde}:${i + 1} — termo proibido «${mascara(t)}»`);
    if (!comRegrasDeArquivo) continue;
    for (const m of linha.matchAll(EMAIL)) {
      if (!DOMINIO_OK.test(m[1])) achados.push(`${onde}:${i + 1} — e-mail fora da lista de permitidos «${mascara(m[0])}»`);
    }
    for (const r of REGRAS) if (r.re.test(linha)) achados.push(`${onde}:${i + 1} — ${r.nome}`);
    if (!/\bre:\s*\//.test(linha)) for (const r of AVISOS) if (r.re.test(linha)) avisos.push(`${onde}:${i + 1} — ${r.nome}`);
  }
}

function varreNome(caminho) {
  const termos = new Set(testaTermos(normaliza(caminho)));
  for (const t of termos) achados.push(`${caminho} — NOME de arquivo/pasta com termo proibido «${mascara(t)}»`);
}

const ehBinario = (buf) => buf.subarray(0, 8000).includes(0);

function varreArquivo(caminho, buf) {
  varreNome(caminho);
  if (buf.length > MAX_BYTES) { avisos.push(`${caminho} — maior que 20 MB, conteúdo não varrido`); return; }
  if (ehBinario(buf)) {
    if (!BINARIOS) return;
    varreTexto(`${caminho} (binário)`, buf.toString('latin1'), { comRegrasDeArquivo: false });
    return;
  }
  varreTexto(caminho, buf.toString('utf8'));
}

// ── 1) arquivos ─────────────────────────────────────────────────────────────
let arquivos;
if (MODO_TUDO) {
  arquivos = git(['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: raiz })
    .toString().split('\0').filter(Boolean);
} else {
  arquivos = git(['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR'], { cwd: raiz })
    .toString().split('\0').filter(Boolean);
}
arquivos = [...new Set(arquivos)];
let lidos = 0;
for (const f of arquivos) {
  try {
    const buf = MODO_TUDO ? readFileSync(join(raiz, f)) : git(['show', `:${f}`], { cwd: raiz });
    varreArquivo(f, buf);
    lidos++;
  } catch {
    varreNome(f); // arquivo removido no disco ou ilegível: ainda confere o nome
  }
}

// ── 2) identidade que vai assinar o próximo commit ──────────────────────────
for (const v of ['GIT_AUTHOR_IDENT', 'GIT_COMMITTER_IDENT']) {
  try {
    const ident = git(['var', v], { cwd: raiz }).toString().trim();
    varreTexto(`identidade git (${v})`, ident.replace(/\s\d+\s[+-]\d{4}$/, ''), { comRegrasDeArquivo: false });
    if (/\.com\.br\b/i.test(ident)) achados.push(`identidade git (${v}) — domínio .com.br`);
  } catch { /* sem identidade configurada */ }
}

// ── 3) histórico ────────────────────────────────────────────────────────────
let commits = 0;
if (HISTORICO) {
  let existe = true;
  try { git(['rev-parse', '--verify', '--quiet', 'HEAD'], { cwd: raiz }); } catch { existe = false; }
  // Projeto que adotou o modelo: scripts/vazamento/historico-desde guarda o commit de adoção e só o que veio
  // DEPOIS dele é varrido (o histórico anterior é do próprio projeto e já está publicado). O conteúdo atual
  // dos arquivos continua sempre varrido por --tudo. O arquivo é versionado: mudá-lo aparece no PR.
  const arqDesde = join(raiz, 'scripts', 'vazamento', 'historico-desde');
  const desde = existsSync(arqDesde) ? readFileSync(arqDesde, 'utf8').trim() : '';
  if (desde && !/^[0-9a-f]{7,40}$/i.test(desde)) {
    console.error(`❌ guard-vazamento: scripts/vazamento/historico-desde não é um hash de commit («${desde.slice(0, 20)}»).`);
    process.exit(2);
  }
  const faixa = desde ? ['--all', '--not', desde] : ['--all'];
  if (existe) {
    const meta = git(['log', '--format=%H%x09%an%x09%ae%x09%cn%x09%ce%x09%B%x1e', ...faixa], { cwd: raiz })
      .toString().split('\x1e').map((s) => s.trim()).filter(Boolean);
    for (const reg of meta) {
      const [h, an, ae, cn, ce, ...resto] = reg.split('\t');
      commits++;
      const onde = `commit ${h.slice(0, 8)}`;
      varreTexto(`${onde} (autor)`, `${an}\n${ae}\n${cn}\n${ce}`, { comRegrasDeArquivo: false });
      varreTexto(`${onde} (mensagem)`, resto.join('\t'), { comRegrasDeArquivo: false });
      if (/\.com\.br\b/i.test(`${ae} ${ce}`)) achados.push(`${onde} — e-mail de autor com domínio .com.br`);
    }
    // conteúdo de TODAS as versões (inclui o que já foi apagado em commits posteriores)
    const patch = git(['log', '-p', '--no-color', '--format=%x1e%H', ...faixa], { cwd: raiz }).toString();
    varreTexto('histórico (git log -p)', patch);
  }
}

// ── saída ───────────────────────────────────────────────────────────────────
const unicos = (l) => [...new Set(l)];
for (const a of avisosConfig) console.log(`⚠️  ${a}`);
if (excecoes.length) {
  console.log(`ℹ️  ${excecoes.length} exceção(ões) por «${MARCADOR}»:`);
  for (const e of unicos(excecoes)) console.log(`   · ${e}`);
}
const av = unicos(avisos);
if (av.length) {
  console.log(`⚠️  ${av.length} aviso(s) (não reprovam):`);
  for (const a of av.slice(0, 20)) console.log(`   · ${a}`);
  if (av.length > 20) console.log(`   · … e mais ${av.length - 20}`);
}
const ach = unicos(achados);
if (ach.length) {
  console.error(`\n❌ guard-vazamento: ${ach.length} problema(s) — nada foi enviado/commitado.`);
  for (const a of ach.slice(0, 60)) console.error(`   · ${a}`);
  if (ach.length > 60) console.error(`   · … e mais ${ach.length - 60}`);
  console.error('   Corrija o texto. Exceção só por linha: marcador «vazamento-ok» + dois-pontos + motivo.');
  process.exit(1);
}
console.log(`✅ guard-vazamento: limpo (${lidos} arquivo(s)${HISTORICO ? `, ${commits} commit(s)` : ''}).`);
