#!/usr/bin/env node
/**
 * Auditoria visual: cada página × 2 temas (claro/escuro) × 2 telas (computador/celular).
 * Tira foto e falha se houver rolagem horizontal, erro no console ou página que não abre.
 *
 *   BASE_URL=http://localhost:3000 node .claude/testes/visual/visual-audit.mjs
 *   VISUAL_COOKIE="sb-localhost-auth-token=base64-..."   (opcional: audita também as páginas privadas)
 *   APP_SLUG=meu-app                                     (a chave do tema é <slug>-tema)
 *
 * Playwright NÃO é dependência do modelo (é pesado). Instale só se for usar:
 *   npm i -D playwright && npx playwright install chromium
 * As fotos vão para .dados/visual/ (ignorado pelo git; podem mostrar dados reais, não as versione).
 */
import { mkdirSync } from 'node:fs';

/** Edite: as páginas do SEU app. `privada: true` só roda com VISUAL_COOKIE. */
const PAGES = [
  { rota: '/', nome: 'inicio-publico' },
  { rota: '/login', nome: 'login' },
  { rota: '/inicio', nome: 'inicio', privada: true },
  { rota: '/cadastros/itens', nome: 'itens', privada: true },
  { rota: '/administracao/usuarios', nome: 'usuarios', privada: true },
  { rota: '/administracao/permissoes', nome: 'permissoes', privada: true },
  { rota: '/administracao/lixeira', nome: 'lixeira', privada: true },
];
const TELAS = [{ nome: 'desktop', width: 1366, height: 800 }, { nome: 'celular', width: 390, height: 800 }];
const TEMAS = ['claro', 'escuro'];

const base = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const slug = process.env.APP_SLUG || 'meu-app';
const cookie = process.env.VISUAL_COOKIE;

let pw;
try { pw = await import('playwright'); } catch {
  console.error('❌ Playwright não está instalado. Rode: npm i -D playwright && npx playwright install chromium');
  process.exit(1);
}
mkdirSync('.dados/visual', { recursive: true });
const browser = await pw.chromium.launch();
let falhas = 0;
try {
  for (const p of PAGES) {
    if (p.privada && !cookie) { console.log(`⏭  ${p.rota} — PULADA (sem VISUAL_COOKIE)`); continue; }
    for (const tema of TEMAS) for (const tela of TELAS) {
      const ctx = await browser.newContext({ viewport: { width: tela.width, height: tela.height } });
      if (cookie) {
        const [nome, ...resto] = cookie.split('=');
        await ctx.addCookies([{ name: nome, value: resto.join('='), url: base }]);
      }
      await ctx.addInitScript(([k, v]) => { try { localStorage.setItem(k, v); } catch {} }, [`${slug}-tema`, tema]);
      const page = await ctx.newPage();
      const erros = [];
      page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
      page.on('pageerror', (e) => erros.push(String(e)));
      const resp = await page.goto(base + p.rota, { waitUntil: 'networkidle' }).catch((e) => ({ status: () => 0, erro: e }));
      const problemas = [];
      if (!resp || resp.status() >= 400 || resp.status() === 0) problemas.push(`status ${resp?.status?.()}`);
      const larg = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth).catch(() => 0);
      if (larg > 1) problemas.push(`rolagem horizontal de ${larg}px`);
      const t = await page.evaluate(() => document.documentElement.getAttribute('data-theme')).catch(() => null);
      if (t !== tema) problemas.push(`tema aplicado «${t}», esperado «${tema}»`);
      if (erros.length) problemas.push(`${erros.length} erro(s) no console: ${erros[0].slice(0, 120)}`);
      await page.screenshot({ path: `.dados/visual/${p.nome}-${tema}-${tela.nome}.png`, fullPage: true });
      console.log(`${problemas.length ? '❌' : '✅'} ${p.rota} · ${tema} · ${tela.nome}${problemas.length ? ' — ' + problemas.join('; ') : ''}`);
      if (problemas.length) falhas++;
      await ctx.close();
    }
  }
} finally { await browser.close(); }
console.log(falhas ? `\nFALHOU — ${falhas} combinação(ões) com problema.` : '\nOK — nenhuma combinação com problema.');
process.exit(falhas ? 1 : 0);
