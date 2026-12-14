#!/usr/bin/env node
/**
 * Prova o filtro de entrada (src/proxy.ts) com o app REAL (`next start`), sem banco e sem servidor de login:
 * o token é assinado aqui com um segredo de teste e entregue no cookie no formato do @supabase/ssr.
 * Pré-requisito: `npm run build`. Uso: node scripts/testing/smoke-proxy.mjs
 */
import { spawn } from 'node:child_process';
import { SignJWT } from 'jose';

const PORTA = 3077;
const BASE = `http://localhost:${PORTA}`;
const SEGREDO = 'segredo-de-smoke-com-mais-de-32-caracteres-ok';
const env = { ...process.env, PORT: String(PORTA), NODE_ENV: 'production', JWT_SECRET: SEGREDO,
  NEXT_PUBLIC_SUPABASE_URL: 'http://localhost:54321', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-de-teste' };

const token = (extra = {}, seg = SEGREDO, exp = '1h') =>
  new SignJWT({ sub: '11111111-1111-1111-1111-111111111111', email: 'a@exemplo.com', role: 'authenticated', ...extra })
    .setProtectedHeader({ alg: 'HS256' }).setAudience('authenticated').setIssuedAt().setExpirationTime(exp).sign(new TextEncoder().encode(seg));

/** Cookie de sessão no formato do @supabase/ssr (nome = sb-<primeiro rótulo do host>-auth-token). */
async function cookie(t) {
  const agora = Math.floor(Date.now() / 1000);
  const sessao = { access_token: t, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: agora + 3600,
    user: { id: '11111111-1111-1111-1111-111111111111', email: 'a@exemplo.com', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2030-01-01T00:00:00Z' } };
  return `sb-localhost-auth-token=base64-${Buffer.from(JSON.stringify(sessao)).toString('base64url')}`;
}
const pedir = (caminho, headers = {}) => fetch(BASE + caminho, { redirect: 'manual', headers });

let falhas = 0;
const ok = (c, m) => { console.log(`  ${c ? '✅' : '❌'} ${m}`); if (!c) falhas++; };

const filho = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(PORTA)], { env, stdio: 'ignore' });
try {
  for (let i = 0; i < 60; i++) { try { await fetch(BASE); break; } catch { await new Promise((r) => setTimeout(r, 500)); } }

  console.log('\n▸ anônimo');
  let r = await pedir('/inicio');
  ok(r.status === 307 && r.headers.get('location')?.includes('/login?proximo=%2Finicio'), 'página privada → redireciona para /login?proximo=/inicio');
  r = await pedir('/api/me');
  ok(r.status === 401, 'API privada → 401');
  r = await pedir('/api/me', { 'x-app-user-id': 'forjado', 'x-app-user-email': 'hacker@exemplo.com' });
  ok(r.status === 401, 'cabeçalho de identidade FORJADO não vale → 401');
  ok((await pedir('/')).status === 200, 'página pública (/) abre');
  ok((await pedir('/login')).status === 200, '/login abre');
  ok((await pedir('/api/anexos/123e4567-e89b-12d3-a456-426614174000')).status === 401, 'baixar anexo sem login → 401');
  r = await pedir('/cadastros/itens');
  ok(r.status === 307 && r.headers.get('location')?.includes('/login?proximo='), 'a Grade de itens exige login');

  console.log('\n▸ logado (token válido no cookie)');
  const ck = await cookie(await token());
  r = await pedir('/api/me', { cookie: ck });
  const corpo = r.ok ? await r.json() : null;
  ok(r.status === 200 && corpo?.userEmail === 'a@exemplo.com', 'API privada → 200 com a identidade do token');
  r = await pedir('/api/me', { cookie: ck, 'x-app-user-id': 'forjado', 'x-app-user-email': 'hacker@exemplo.com' });
  const c2 = r.ok ? await r.json() : null;
  ok(c2?.userEmail === 'a@exemplo.com' && c2?.userId !== 'forjado', 'cabeçalho forjado é SUBSTITUÍDO pelo do token');
  ok((await pedir('/inicio', { cookie: ck })).status === 200, 'página privada abre');
  ok((await pedir('/cadastros/itens?q=ab&f_status=ativo', { cookie: ck })).status === 200, 'a Grade de itens abre logado (com filtros no endereço)');
  r = await pedir('/login', { cookie: ck });
  ok(r.status === 307 && r.headers.get('location')?.endsWith('/inicio'), '/login logado → manda para /inicio');

  console.log('\n▸ token ruim no cookie');
  r = await pedir('/api/me', { cookie: await cookie(await token({}, 'segredo-errado-com-mais-de-32-caracteres!!')) });
  ok(r.status === 401, 'assinatura inválida → 401');
  r = await pedir('/api/me', { cookie: await cookie(await token({ role: 'anon' })) });
  ok(r.status === 401, 'token de role anon → 401');
} finally {
  filho.kill();
}
console.log(`\n${'─'.repeat(58)}`);
console.log(falhas ? `FALHOU — ${falhas}` : 'OK — filtro de entrada provado com o app real.');
process.exit(falhas ? 1 : 0);
