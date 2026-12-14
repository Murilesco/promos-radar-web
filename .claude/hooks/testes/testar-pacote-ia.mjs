#!/usr/bin/env node
/**
 * Prova o pacote da IA: agentes e skills com YAML válido, ganchos extras (lembrete de convenção,
 * sugestão de agente, estado antes de compactar), registro de disparos, revisão de avisos e
 * consistência do settings.json. Leve: só node puro (js-yaml é opcional; sem ele a checagem de YAML é pulada e avisada).
 *   node .claude/hooks/testes/testar-pacote-ia.mjs
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const raiz = process.cwd();
let falhas = 0;
let puladas = 0;
const ok = (c, m) => { console.log(`  ${c ? '✅' : '❌'} ${m}`); if (!c) falhas++; };
const roda = (script, entrada, env = {}) => spawnSync('node', [script], {
  cwd: raiz, input: JSON.stringify(entrada), encoding: 'utf8', env: { ...process.env, ...env },
});
const pasta = mkdtempSync(join(tmpdir(), 'avisos-'));
const ENV = { CLAUDE_AVISOS_DIR: pasta };

// ── YAML dos agentes e skills ───────────────────────────────────────────────
console.log('\n▸ agentes e skills (YAML válido)');
let yaml = null;
try { yaml = createRequire(join(raiz, 'package.json'))('js-yaml'); } catch { /* sem js-yaml */ }
const frontmatter = (t) => t.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1];
const arquivos = [
  ...readdirSync('.claude/agents').filter((f) => f.endsWith('.md')).map((f) => `.claude/agents/${f}`),
  ...readdirSync('.claude/skills').map((d) => `.claude/skills/${d}/SKILL.md`),
];
ok(arquivos.length >= 9, `${arquivos.length} arquivos de agente/skill encontrados`);
if (!yaml) { puladas++; console.log('  ⚠️  js-yaml indisponível (rode npm ci): YAML NÃO validado'); }
for (const f of arquivos) {
  const fm = frontmatter(readFileSync(f, 'utf8'));
  if (!fm) { ok(false, `${f}: sem frontmatter`); continue; }
  if (!yaml) continue;
  try {
    const d = yaml.load(fm);
    ok(typeof d.name === 'string' && typeof d.description === 'string' && d.description.length > 40, `${f}: name e description válidos`);
  } catch (e) { ok(false, `${f}: YAML inválido — ${e.message.split('\n')[0]}`); }
}

// ── settings.json ───────────────────────────────────────────────────────────
console.log('\n▸ settings.json');
const settings = JSON.parse(readFileSync('.claude/settings.json', 'utf8'));
const cmds = Object.values(settings.hooks).flat().flatMap((g) => g.hooks.map((h) => h.command));
for (const c of cmds) {
  const arq = c.match(/\.claude\/hooks\/[\w.-]+\.mjs/)?.[0];
  ok(arq && existsSync(arq), `gancho registrado existe: ${arq}`);
}
for (const nome of ['lembrete-convencao', 'post-edit-notify', 'pre-compact', 'pre-edit-warn', 'bloqueia-push-vazamento', 'bloqueia-busca-gigante']) {
  ok(cmds.some((c) => c.includes(`${nome}.mjs`)), `${nome} está no settings.json`);
}

// ── lembrete-convencao ──────────────────────────────────────────────────────
console.log('\n▸ lembrete-convencao');
const lembrar = (fp) => roda('.claude/hooks/lembrete-convencao.mjs', { tool_input: { file_path: fp } }, ENV);
let r = lembrar('C:\\x\\src\\components\\shared\\anexos\\Novo.tsx');
ok(r.status === 0 && /convencoes-por-dominio\.md#anexos/.test(r.stdout), 'pasta de anexos aponta a seção «anexos»');
r = lembrar('src/components/shared/grade-cadastro/Nova.tsx');
ok(/COMPONENTE NOVO/.test(r.stdout) && /#cadastros-grade/.test(r.stdout), 'arquivo novo em componentes dá o aviso de reuso + domínio');
r = lembrar('src/hooks/use-coisa-nova.ts');
ok(/HOOK NOVO/.test(r.stdout), 'hook novo lembra a chave de cache');
r = lembrar('README.md');
ok(r.status === 0 && r.stdout === '', 'CONTRAPROVA: arquivo comum não gera aviso');
r = roda('.claude/hooks/lembrete-convencao.mjs', {}, ENV);
ok(r.status === 0 && r.stdout === '', 'entrada sem caminho não quebra');
const reg = join(pasta, 'avisos-hooks.jsonl');
ok(existsSync(reg) && readFileSync(reg, 'utf8').includes('dominio:anexos'), 'o disparo foi registrado (dominio:anexos)');
const { DOMINIOS, DOC } = await import(pathToFileURL(join(raiz, '.claude/hooks/lembrete-convencao.mjs')).href);
const doc = readFileSync(DOC, 'utf8');
const slug = (h) => h.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s/g, '-');
const slugs = new Set([...doc.matchAll(/^## (.+)$/gm)].map((m) => slug(m[1])));
for (const [, nome, ancora] of DOMINIOS) ok(slugs.has(ancora), `âncora «${ancora}» existe em ${DOC} (${nome})`);

// ── post-edit-notify ────────────────────────────────────────────────────────
console.log('\n▸ post-edit-notify');
const notificar = (fp) => roda('.claude/hooks/post-edit-notify.mjs', { tool_input: { file_path: fp } }, ENV);
r = notificar('migrations/0099_x.sql');
ok(/dba/.test(r.stdout), 'migration sugere dba');
r = notificar('src/app/api/algo/route.ts');
ok(/seguranca/.test(r.stdout), 'rota de API sugere seguranca');
r = notificar('docs/qualquer.md');
ok(r.status === 0 && r.stdout === '', 'CONTRAPROVA: documento comum não sugere nada');

// ── pre-compact ─────────────────────────────────────────────────────────────
console.log('\n▸ pre-compact');
r = roda('.claude/hooks/pre-compact.mjs', {}, ENV);
let j = null; try { j = JSON.parse(r.stdout); } catch { /* */ }
ok(r.status === 0 && /branch:/.test(j?.hookSpecificOutput?.additionalContext || ''), 'injeta o estado do git em JSON válido');

// ── bloqueia-busca-gigante ──────────────────────────────────────────────────
console.log('\n▸ bloqueia-busca-gigante');
const busca = (command) => roda('.claude/hooks/bloqueia-busca-gigante.mjs', { tool_input: { command } });
r = busca("grep -o 'x' ~/.claude/projects/proj/conversa.jsonl");
ok(r.status === 2 && /BLOQUEADO/.test(r.stderr), 'barra grep sobre histórico .jsonl');
r = busca('cd ~/.claude/projects/proj && cat *.jsonl | sort');
ok(r.status === 2, 'barra mesmo com o caminho num cd anterior');
r = busca('tail -n 50 historico.jsonl');
ok(r.status === 0, 'CONTRAPROVA: tail no fim do arquivo passa');
r = busca('grep -rn useQuery src/hooks');
ok(r.status === 0, 'CONTRAPROVA: grep normal no código passa');
r = roda('.claude/hooks/bloqueia-busca-gigante.mjs', 'não é json');
ok(r.status === 0, 'entrada inválida não quebra');

// ── revisar-avisos ──────────────────────────────────────────────────────────
console.log('\n▸ revisar-avisos');
r = spawnSync('node', ['scripts/revisar-avisos.mjs', '30'], { cwd: raiz, encoding: 'utf8', env: { ...process.env, ...ENV } });
ok(r.status === 0 && /disparos/.test(r.stdout) && /dominio:anexos/.test(r.stdout), 'resume os disparos registrados');
r = spawnSync('node', ['scripts/revisar-avisos.mjs', '30'], { cwd: raiz, encoding: 'utf8', env: { ...process.env, CLAUDE_AVISOS_DIR: join(pasta, 'vazio') } });
ok(r.status === 0 && /Nenhum registro/.test(r.stdout), 'sem registro, diz isso sem quebrar');

rmSync(pasta, { recursive: true, force: true });
console.log(falhas ? `\n❌ ${falhas} falha(s)` : `\n✅ pacote da IA: tudo provado${puladas ? ` (com ${puladas} checagem pulada: veja ⚠️)` : ''}`);
process.exit(falhas ? 1 : 0);
