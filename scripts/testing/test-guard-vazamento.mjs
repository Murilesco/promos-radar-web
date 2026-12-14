#!/usr/bin/env node
/**
 * Contraprova da trava anti-vazamento (scripts/guard-vazamento.mjs).
 * Roda tudo num repositório TEMPORÁRIO com uma lista de termos FALSA: não depende
 * da lista real e não suja este repositório.
 *
 *   node scripts/testing/test-guard-vazamento.mjs
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contraprova, relatar, rodarGuard } from './lib/contraprova.mjs';

const aqui = dirname(fileURLToPath(import.meta.url));
const guardReal = join(aqui, '..', 'guard-vazamento.mjs');

const TERMO = 'zzfantasma';           // termo falso, só existe neste teste
const TERMO2 = 'quimera dourada';     // termo falso de duas palavras (testa pares de palavras)

const tmp = mkdtempSync(join(tmpdir(), 'guard-vazamento-'));
const git = (...a) => execFileSync('git', a, { cwd: tmp, stdio: 'ignore' });
mkdirSync(join(tmp, 'scripts'), { recursive: true });
const guard = join('scripts', 'guard-vazamento.mjs');
copyFileSync(guardReal, join(tmp, guard));
git('init', '-q');
git('config', 'user.name', 'Pessoa Teste');
git('config', 'user.email', 'pessoa@exemplo.com');
git('config', 'commit.gpgsign', 'false');
writeFileSync(join(tmp, 'README.md'), '# Projeto limpo\n');
git('add', '-A');
git('commit', '-q', '-m', 'base limpa');

const lista = join(tmp, '..', `${tmp.split(/[\\/]/).pop()}-lista.txt`);
writeFileSync(lista, `# lista falsa de teste\n${TERMO}\n${TERMO2}\n`);
const hashFile = `${lista}.sha256`;
const h = (s) => createHash('sha256').update(s).digest('hex');
writeFileSync(hashFile, `${h(TERMO)}\n${h('quimera dourada')}\n`);
const SEM = join(tmp, 'nao-existe.txt');

const envTexto = { GUARD_PROIBIDAS: lista, GUARD_HASHES: SEM };
const envHash = { GUARD_PROIBIDAS: SEM, GUARD_HASHES: hashFile };
const plantar = (nome, conteudo) => () => writeFileSync(join(tmp, nome), conteudo);
const remover = (nome) => () => rmSync(join(tmp, nome), { force: true });
const caso = (nome, ok, detalhe) => ({ nome, ok, etapas: [{ passo: nome, ok, detalhe }] });

const resultados = [];
try {
  resultados.push(contraprova({
    nome: 'termo proibido no CONTEÚDO (lista em texto)', guard, args: ['--tudo'], env: envTexto, cwd: tmp,
    quebrar: plantar('plantado.md', `texto normal\nmenção a ${TERMO.toUpperCase()} aqui\n`),
    restaurar: remover('plantado.md'),
  }));
  resultados.push(contraprova({
    nome: 'termo proibido no NOME do arquivo', guard, args: ['--tudo'], env: envTexto, cwd: tmp,
    quebrar: plantar(`${TERMO}-notas.md`, 'conteúdo inocente\n'),
    restaurar: remover(`${TERMO}-notas.md`),
  }));
  resultados.push(contraprova({
    nome: 'termo proibido via RESUMOS sha256 (sem lista em texto)', guard, args: ['--tudo'], env: envHash, cwd: tmp,
    quebrar: plantar('plantado.md', `isto cita a Quimera   Dourada no meio\n`),
    restaurar: remover('plantado.md'),
  }));
  resultados.push(contraprova({
    nome: 'arquivo no commit (--staged, usado no pre-commit)', guard, args: [], env: envTexto, cwd: tmp,
    quebrar: () => { plantar('plantado.md', `${TERMO}\n`)(); git('add', 'plantado.md'); },
    restaurar: () => { try { git('rm', '-q', '-f', '--cached', 'plantado.md'); } catch { /* nada */ } remover('plantado.md')(); },
  }));
  resultados.push(contraprova({
    nome: 'e-mail real (padrão genérico)', guard, args: ['--tudo'], env: envTexto, cwd: tmp,
    quebrar: plantar('contato.md', `fale com fulano@empresa.${'com'}.${'br'}\n`),
    restaurar: remover('contato.md'),
  }));
  resultados.push(contraprova({
    nome: 'IP de rede privada (padrão genérico)', guard, args: ['--tudo'], env: envTexto, cwd: tmp,
    quebrar: plantar('rede.md', `servidor em ${[192,168,10,5].join('.')}\n`),
    restaurar: remover('rede.md'),
  }));
  resultados.push(contraprova({
    nome: 'chave privada (padrão genérico)', guard, args: ['--tudo'], env: envTexto, cwd: tmp,
    quebrar: plantar('chave.pem', `-----BEGIN ${'RSA '}PRIVATE KEY-----\nabc\n`),
    restaurar: remover('chave.pem'),
  }));

  // autor de commit com termo proibido (histórico)
  {
    const etapas = [];
    const limpo = rodarGuard(guard, tmp, { args: ['--tudo', '--historico'], env: envTexto });
    etapas.push({ passo: 'histórico limpo passa', ok: limpo === 0, detalhe: `exit ${limpo}` });
    writeFileSync(join(tmp, 'a.md'), 'ok\n');
    git('add', 'a.md');
    git('-c', `user.name=${TERMO} silva`, '-c', 'user.email=x@exemplo.com', 'commit', '-q', '-m', 'commit com autor ruim');
    const ruim = rodarGuard(guard, tmp, { args: ['--tudo', '--historico'], env: envTexto });
    etapas.push({ passo: 'REPROVA autor de commit com termo proibido', ok: ruim !== 0 && ruim !== null, detalhe: `exit ${ruim}` });
    const semHist = rodarGuard(guard, tmp, { args: ['--tudo'], env: envTexto });
    etapas.push({ passo: 'sem --historico o autor não é varrido (comportamento documentado)', ok: semHist === 0, detalhe: `exit ${semHist}` });
    resultados.push({ nome: 'autor de commit (histórico)', ok: etapas.every((e) => e.ok), etapas });
  }

  // histórico a partir da adoção (scripts/vazamento/historico-desde)
  {
    const etapas = [];
    const base = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: tmp, encoding: 'utf8' }).trim(); // inclui o autor ruim acima
    const arq = join(tmp, 'scripts', 'vazamento', 'historico-desde');
    mkdirSync(dirname(arq), { recursive: true });
    writeFileSync(arq, `${base}\n`);
    const antes = rodarGuard(guard, tmp, { args: ['--tudo', '--historico'], env: envTexto });
    etapas.push({ passo: 'histórico anterior à adoção não é varrido', ok: antes === 0, detalhe: `exit ${antes}` });
    git('-c', `user.name=${TERMO} silva`, '-c', 'user.email=x@exemplo.com', 'commit', '-q', '--allow-empty', '-m', 'commit ruim depois da adoção');
    const depois = rodarGuard(guard, tmp, { args: ['--tudo', '--historico'], env: envTexto });
    etapas.push({ passo: 'REPROVA commit ruim feito DEPOIS da adoção', ok: depois !== 0 && depois !== null, detalhe: `exit ${depois}` });
    writeFileSync(arq, 'nao-e-hash\n');
    const invalido = rodarGuard(guard, tmp, { args: ['--tudo', '--historico'], env: envTexto });
    etapas.push({ passo: 'REPROVA historico-desde que não é hash', ok: invalido === 2, detalhe: `exit ${invalido}` });
    rmSync(arq, { force: true });
    git('reset', '-q', '--hard', base);
    resultados.push({ nome: 'histórico a partir da adoção', ok: etapas.every((e) => e.ok), etapas });
  }

  // exceção por linha
  {
    writeFileSync(join(tmp, 'excecao.md'), `${TERMO} ${'vazamento'}-ok: exemplo de teste\n`);
    const c = rodarGuard(guard, tmp, { args: ['--tudo'], env: envTexto });
    rmSync(join(tmp, 'excecao.md'), { force: true });
    resultados.push(caso('exceção por linha com motivo é aceita', c === 0, `exit ${c}`));
  }

  // lista ausente → reprova, nunca passa em silêncio
  {
    const c = rodarGuard(guard, tmp, { args: ['--tudo'], env: { GUARD_PROIBIDAS: SEM, GUARD_HASHES: SEM } });
    resultados.push(caso('lista ausente (texto e resumos) REPROVA', c !== 0 && c !== null, `exit ${c}`));
    const c2 = rodarGuard(guard, tmp, { args: ['--tudo'], env: { GUARD_PROIBIDAS: SEM, GUARD_HASHES: hashFile, GUARD_EXIGIR_LISTA: '1' } });
    resultados.push(caso('GUARD_EXIGIR_LISTA=1 sem lista em texto REPROVA', c2 !== 0 && c2 !== null, `exit ${c2}`));
  }

  // árvore limpa passa
  {
    const c = rodarGuard(guard, tmp, { args: ['--tudo'], env: envTexto });
    resultados.push(caso('árvore limpa PASSA', c === 0, `exit ${c}`));
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
  for (const f of [lista, hashFile]) if (existsSync(f)) rmSync(f, { force: true });
}

process.exit(relatar(resultados));
