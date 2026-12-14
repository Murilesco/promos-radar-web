-- 0011 — o papel anon (visitante sem login) não tem privilégio nenhum em tabela de public.
-- Em Supabase cloud o padrão dá TODOS os privilégios (inclusive TRUNCATE, que a RLS não barra) a anon;
-- aqui fechamos o que existe e o que for criado depois. Idempotente. A trava scripts/guard-rls.mjs confere.

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
