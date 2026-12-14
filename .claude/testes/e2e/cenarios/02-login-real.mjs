/**
 * Login de verdade no serviço oficial de autenticação (GoTrue) e uso do token no app.
 * Precisa da pilha no ar (infra/local) e de um usuário criado (npm run seed:dev):
 *   E2E_AUTH_URL=http://localhost:54321/auth/v1 E2E_ANON_KEY=... E2E_EMAIL=... E2E_SENHA=... (e BASE_URL)
 */
export default {
  nome: 'Login real (GoTrue) → /api/me',
  precisa: ['E2E_AUTH_URL', 'E2E_ANON_KEY', 'E2E_EMAIL', 'E2E_SENHA'],
  async rodar({ ok, pedir }) {
    const r = await fetch(`${process.env.E2E_AUTH_URL}/token?grant_type=password`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: process.env.E2E_ANON_KEY },
      body: JSON.stringify({ email: process.env.E2E_EMAIL, password: process.env.E2E_SENHA }),
    });
    ok(r.ok, 'senha correta entra no serviço de login');
    const sessao = r.ok ? await r.json() : null;
    if (!sessao) return;
    const nome = process.env.E2E_COOKIE_NOME || 'sb-localhost-auth-token';
    const ck = `${nome}=base64-${Buffer.from(JSON.stringify(sessao)).toString('base64url')}`;
    const me = await pedir('/api/me', { headers: { cookie: ck } });
    const corpo = me.ok ? await me.json() : null;
    ok(me.status === 200 && corpo?.userEmail === process.env.E2E_EMAIL, '/api/me devolve o e-mail de quem entrou');
    const ruim = await fetch(`${process.env.E2E_AUTH_URL}/token?grant_type=password`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: process.env.E2E_ANON_KEY },
      body: JSON.stringify({ email: process.env.E2E_EMAIL, password: 'senha-errada-xyz' }),
    });
    ok(ruim.status === 400, 'senha errada é recusada');
  },
};
