#!/usr/bin/env node
/**
 * publicar.mjs — o ÚNICO caminho para pôr o site no ar (Vercel). Ver docs/guias/publicar.md.
 *
 *   npm run publicar -- --ensaio   # confere tudo e mostra o que subiria; não publica
 *   npm run publicar               # confere, publica, testa e marca a versão
 *
 * Etapas, nesta ordem:
 *  1. recusa se não estiver na main, com a árvore limpa e igual à origin/main;
 *  2. mostra os commits desde a marca `producao` (tag do git);
 *  3. roda a conferência completa (tipos, lint, testes, travas);  --ensaio para aqui;
 *  4. `vercel deploy --prod`;
 *  5. teste de fumaça no endereço de produção;
 *  6. move a tag `producao` para o commit publicado e a envia.
 * Para voltar: `npx vercel rollback` (volta ao deploy anterior) — ver o guia.
 */
import { execSync, spawnSync } from 'node:child_process'

const ENSAIO = process.argv.includes('--ensaio')
const URL_PRODUCAO = (process.env.URL_PRODUCAO || 'https://promos-radar-web.vercel.app').replace(/\/$/, '')

const sh = (cmd) => execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const falhar = (msg) => {
  console.error(`\n❌ ${msg}`)
  process.exit(1)
}
const rodar = (rotulo, cmd, args) => {
  console.log(`\n▸ ${rotulo}`)
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' })
  if (r.status !== 0) falhar(`${rotulo} reprovou — nada foi publicado.`)
}

// 1. estado do repositório
const ramo = sh('git rev-parse --abbrev-ref HEAD')
if (ramo !== 'main') falhar(`Publicação só a partir da main (você está em «${ramo}»).`)
if (sh('git status --porcelain')) falhar('Há mudanças não commitadas. Commit ou descarte antes de publicar.')
sh('git fetch origin main --tags --quiet')
const local = sh('git rev-parse HEAD')
if (local !== sh('git rev-parse origin/main')) falhar('A main local está diferente da origin/main. Envie (push) ou atualize (pull) antes.')

// 2. o que vai subir
let desde = ''
try {
  desde = sh('git rev-parse --verify --quiet producao')
} catch {
  desde = ''
}
console.log(desde ? `\nCommits desde a última publicação (${desde.slice(0, 7)}):` : '\nPrimeira publicação por este caminho (sem tag «producao»).')
if (desde) console.log(sh(`git log --oneline ${desde}..HEAD`) || '  (nenhum commit novo)')

// 3. conferência
rodar('Tipos', 'npm', ['run', 'tsc:check'])
rodar('Lint', 'npm', ['run', 'lint'])
rodar('Testes', 'npm', ['run', 'test:unit'])
rodar('Travas', 'npm', ['run', 'guards'])
if (ENSAIO) {
  console.log('\n✅ Ensaio concluído: tudo conferido, nada publicado.')
  process.exit(0)
}

// 4. publicação
rodar('Publicação na Vercel', 'npx', ['vercel', 'deploy', '--prod', '--yes'])

// 5. teste de fumaça
console.log(`\n▸ Teste de fumaça em ${URL_PRODUCAO}`)
const casos = [
  { caminho: '/', esperado: 200 },
  { caminho: '/login', esperado: 200 },
  { caminho: '/api/produtos', esperado: 200 },
  { caminho: '/alertas', esperado: 307 }, // página protegida sem sessão → /login
  { caminho: '/api/curadoria/anuncios?q=teste', esperado: 401 }, // rota protegida sem sessão
]
let ok = true
for (const c of casos) {
  const r = await fetch(`${URL_PRODUCAO}${c.caminho}`, { redirect: 'manual', signal: AbortSignal.timeout(20_000) }).catch(() => null)
  const status = r?.status ?? 'sem resposta'
  const passou = status === c.esperado
  ok &&= passou
  console.log(`  ${passou ? '✓' : '✗'} ${c.caminho} → ${status} (esperado ${c.esperado})`)
}
if (!ok) falhar('O teste de fumaça falhou. Volte a versão anterior com `npx vercel rollback` e investigue.')

// 6. marca a versão publicada
sh(`git tag -f producao ${local}`)
sh('git push -f origin producao')
console.log(`\n✅ Publicado: ${local.slice(0, 7)} está no ar em ${URL_PRODUCAO} (tag «producao» movida).`)
