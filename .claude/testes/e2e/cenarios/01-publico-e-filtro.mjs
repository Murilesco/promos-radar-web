/** Páginas públicas abrem; privadas e APIs exigem login (filtro de entrada). */
export default {
  nome: 'Filtro de entrada (sem login)',
  async rodar({ ok, pedir }) {
    ok((await pedir('/')).status === 200, '/ abre');
    ok((await pedir('/login')).status === 200, '/login abre');
    const r = await pedir('/inicio');
    ok(r.status === 307 && (r.headers.get('location') ?? '').includes('/login'), '/inicio sem login → /login');
    ok((await pedir('/api/me')).status === 401, '/api/me sem login → 401');
    ok((await pedir('/api/anexos/123e4567-e89b-12d3-a456-426614174000')).status === 401, 'anexo sem login → 401');
    const forjado = await pedir('/api/me', { headers: { 'x-app-user-id': 'forjado', 'x-app-user-email': 'x@exemplo.com' } });
    ok(forjado.status === 401, 'cabeçalho de identidade forjado não vale');
  },
};
