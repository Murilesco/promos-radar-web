/**
 * Auditoria de RLS e privilégios num banco já migrado (consulta o catálogo do Postgres, não o texto do SQL).
 * Devolve a lista de problemas (vazia = tudo certo). Usada por scripts/guard-rls.mjs.
 *
 * Regras:
 *   1. toda tabela de `public` tem RLS ligada;
 *   2. nenhuma política com USING (true) / WITH CHECK (true) para {public} ou anon
 *      (exceção: `COMMENT ON POLICY ... IS 'rls-aberta: motivo'`);
 *   3. o papel anon não tem privilégio nenhum em tabela de `public` (nem por coluna).
 */
const PRIVS = ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'];

const semParenteses = (t) => {
  let s = String(t ?? '').trim().toLowerCase();
  while (s.startsWith('(') && s.endsWith(')')) s = s.slice(1, -1).trim();
  return s;
};

/** @param {{ query: (sql: string, p?: unknown[]) => Promise<{ rows: any[] }> }} db */
export async function auditarRls(db) {
  const problemas = [];

  const tabelas = (await db.query(
    `SELECT c.oid, c.relname, c.relrowsecurity
       FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') ORDER BY c.relname`,
  )).rows;

  for (const t of tabelas) {
    if (!t.relrowsecurity) problemas.push(`public.${t.relname}: RLS desligada (ALTER TABLE ... ENABLE ROW LEVEL SECURITY)`);
    const privs = [];
    for (const p of PRIVS) {
      const r = (await db.query(`SELECT has_table_privilege('anon', $1::oid, $2) AS tem`, [t.oid, p])).rows[0];
      if (r.tem) privs.push(p);
    }
    const colunas = (await db.query(
      `SELECT has_any_column_privilege('anon', $1::oid, 'SELECT,INSERT,UPDATE,REFERENCES') AS tem`, [t.oid],
    )).rows[0].tem;
    if (privs.length) problemas.push(`public.${t.relname}: anon tem privilégio de tabela (${privs.join(', ')}); faça REVOKE ALL ... FROM anon`);
    else if (colunas) problemas.push(`public.${t.relname}: anon tem privilégio em coluna; faça REVOKE ALL ... FROM anon`);
  }

  const politicas = (await db.query(
    `SELECT p.tablename, p.policyname, p.roles, p.qual, p.with_check,
            (SELECT obj_description(pol.oid, 'pg_policy') FROM pg_policy pol
              WHERE pol.polrelid = format('%I.%I', p.schemaname, p.tablename)::regclass AND pol.polname = p.policyname) AS comentario
       FROM pg_policies p WHERE p.schemaname = 'public' ORDER BY p.tablename, p.policyname`,
  )).rows;

  for (const p of politicas) {
    const papeis = Array.isArray(p.roles) ? p.roles : String(p.roles).replace(/[{}]/g, '').split(',');
    if (!papeis.some((r) => r === 'public' || r === 'anon')) continue;
    if (semParenteses(p.qual) !== 'true' && semParenteses(p.with_check) !== 'true') continue;
    if (/^rls-aberta:\s*\S/i.test(p.comentario ?? '')) continue;
    problemas.push(`public.${p.tablename}: política «${p.policyname}» aberta (true) para ${papeis.join(', ')}; restrinja ou justifique com COMMENT ON POLICY ... IS 'rls-aberta: motivo'`);
  }
  return problemas;
}
