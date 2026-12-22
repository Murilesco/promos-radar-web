-- 0001 — base de compatibilidade: extensões, papéis do banco, schema auth e funções auth.uid()/role()/jwt().
-- Idempotente (pode rodar de novo sem efeito). No Docker local também roda sozinha na criação do banco
-- (infra/local/initdb), para os papéis existirem antes de a API e o login subirem.
-- As SENHAS dos papéis de login NÃO ficam aqui: quem sobe o banco as define (infra/local/initdb/10-senhas.sh).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  -- Papéis usados pela API (PostgREST) conforme o token do usuário.
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN NOINHERIT BYPASSRLS;
  END IF;
  -- Papel de login da API: só "vira" um dos três acima (SET ROLE) a cada pedido.
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticator') THEN
    CREATE ROLE authenticator LOGIN NOINHERIT NOCREATEDB NOCREATEROLE;
  END IF;
  -- Papel do serviço de login (GoTrue): dono do schema auth.
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_auth_admin') THEN
    CREATE ROLE supabase_auth_admin LOGIN NOINHERIT CREATEROLE;
  END IF;
END
$$;

-- Schema do login e funções auth.*: só onde ninguém cuida deles (Docker local, PGlite das travas).
-- No Supabase da nuvem o schema auth e as funções já existem e são do Supabase: mexer neles dá
-- «must be able to SET ROLE supabase_auth_admin» (ensaio em produção, 22/12/2026).
DO $auth$
BEGIN
  IF to_regprocedure('auth.uid()') IS NOT NULL THEN
    RAISE NOTICE '0001: schema auth já existe (Supabase); parte de login pulada';
    RETURN;
  END IF;

  GRANT anon, authenticated, service_role TO authenticator;

  -- O serviço de login cria as tabelas dele (auth.users etc.) ao iniciar.
  CREATE SCHEMA IF NOT EXISTS auth AUTHORIZATION supabase_auth_admin;
  GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;

  -- Dados do token do pedido atual (a API grava em request.jwt.claims a cada pedido).
  CREATE OR REPLACE FUNCTION auth.jwt() RETURNS jsonb
  LANGUAGE sql STABLE AS $$
    SELECT coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
  $$;

  CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
  LANGUAGE sql STABLE AS $$
    SELECT nullif(auth.jwt() ->> 'sub', '')::uuid
  $$;

  CREATE OR REPLACE FUNCTION auth.role() RETURNS text
  LANGUAGE sql STABLE AS $$
    SELECT nullif(auth.jwt() ->> 'role', '')
  $$;

  GRANT EXECUTE ON FUNCTION auth.jwt(), auth.uid(), auth.role() TO anon, authenticated, service_role;
END
$auth$;

-- Schema public: todos os três papéis enxergam; o que cada um pode FAZER é decidido por RLS.
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;
-- authenticated/anon recebem permissão tabela a tabela, em cada migration (princípio do mínimo).
