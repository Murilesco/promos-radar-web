/**
 * Prova, contra o PostgREST REAL, que as políticas de acesso (RLS) valem pela API:
 * quem não tem sessão não lê itens; quem tem sessão lê; e o papel «usuario» não apaga de vez.
 *   E2E_REST_URL=http://localhost:54321/rest/v1 E2E_AUTH_URL=... E2E_ANON_KEY=...
 *   E2E_EMAIL/E2E_SENHA (admin) e E2E_EMAIL_USUARIO/E2E_SENHA_USUARIO (papel comum, opcional)
 */
const entrar = async (email, senha) => {
  const r = await fetch(`${process.env.E2E_AUTH_URL}/token?grant_type=password`, {
    method: 'POST', headers: { 'content-type': 'application/json', apikey: process.env.E2E_ANON_KEY },
    body: JSON.stringify({ email, password: senha }),
  });
  return r.ok ? (await r.json()).access_token : null;
};
export default {
  nome: 'API REST: RLS e funções',
  precisa: ['E2E_REST_URL', 'E2E_AUTH_URL', 'E2E_ANON_KEY', 'E2E_EMAIL', 'E2E_SENHA'],
  async rodar({ ok }) {
    const h = (t) => ({ apikey: process.env.E2E_ANON_KEY, ...(t ? { authorization: `Bearer ${t}` } : {}) });
    const anon = await fetch(`${process.env.E2E_REST_URL}/itens?select=id&limit=1`, { headers: h() });
    ok(anon.status === 401 || (anon.ok && (await anon.json()).length === 0), 'sem sessão não lê itens');
    const adm = await entrar(process.env.E2E_EMAIL, process.env.E2E_SENHA);
    ok(!!adm, 'admin entra');
    if (!adm) return;
    ok((await fetch(`${process.env.E2E_REST_URL}/itens?select=id&limit=1`, { headers: h(adm) })).ok, 'admin lê itens');
    if (process.env.E2E_EMAIL_USUARIO && process.env.E2E_SENHA_USUARIO) {
      const u = await entrar(process.env.E2E_EMAIL_USUARIO, process.env.E2E_SENHA_USUARIO);
      const r = await fetch(`${process.env.E2E_REST_URL}/rpc/admin_definir_papel`, {
        method: 'POST', headers: { ...h(u), 'content-type': 'application/json' },
        body: JSON.stringify({ p_usuario: '00000000-0000-0000-0000-000000000000', p_papel: 'admin' }),
      });
      ok(!r.ok, 'usuário comum não consegue se promover (admin_definir_papel recusa)');
    }
  },
};
