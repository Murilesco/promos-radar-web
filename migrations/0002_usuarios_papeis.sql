-- 0002 — usuários e papéis.
--   papeis    : lista de papéis do projeto (cada projeto cria os seus: aluno, instrutor, paciente…).
--   usuarios  : perfil de cada pessoa que faz login; usuarios.id = auth.users.id (mesmo uuid do login).
--   get_my_role(): papel de quem faz o pedido, para as regras de acesso (RLS).
-- Requer o serviço de login já iniciado (a tabela auth.users precisa existir).

DO $$
BEGIN
  IF to_regclass('auth.users') IS NULL THEN
    RAISE EXCEPTION 'auth.users não existe: suba o serviço de login (auth) e espere ele iniciar antes de aplicar esta migration.';
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END
$$;

CREATE TABLE IF NOT EXISTS public.papeis (
  codigo     text PRIMARY KEY CHECK (codigo ~ '^[a-z][a-z0-9_]{1,39}$'),
  rotulo     text NOT NULL,
  descricao  text,
  is_system  boolean NOT NULL DEFAULT false,  -- papel da base: não pode ser apagado
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.papeis (codigo, rotulo, descricao, is_system) VALUES
  ('admin',   'Administrador', 'Acesso total à administração do sistema.', true),
  ('usuario', 'Usuário',       'Papel padrão de quem acabou de se cadastrar.', true)
ON CONFLICT (codigo) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.usuarios (
  id         uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email      text NOT NULL,
  nome       text,
  papel      text NOT NULL DEFAULT 'usuario' REFERENCES public.papeis (codigo),
  ativo      boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS usuarios_email_uniq ON public.usuarios (lower(email));
CREATE INDEX IF NOT EXISTS usuarios_papel_idx ON public.usuarios (papel);

DROP TRIGGER IF EXISTS usuarios_set_updated_at ON public.usuarios;
CREATE TRIGGER usuarios_set_updated_at BEFORE UPDATE ON public.usuarios
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Papel de quem faz o pedido. SECURITY DEFINER + search_path vazio: lê usuarios sem cair na própria RLS
-- (evita recursão) e sem aceitar objetos "falsos" de outro schema.
-- Usuário bloqueado (ativo = false) não tem papel: a regra de acesso o trata como sem permissão.
CREATE OR REPLACE FUNCTION public.get_my_role() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT u.papel FROM public.usuarios u WHERE u.id = auth.uid() AND u.ativo
$$;
REVOKE ALL ON FUNCTION public.get_my_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated, service_role;

-- Todo cadastro novo no login ganha o perfil em usuarios com o papel padrão.
-- Ninguém se cadastra já como admin: o primeiro admin é promovido à mão (ver docs/guias/guia-do-dev.md).
CREATE OR REPLACE FUNCTION public.handle_novo_login() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.usuarios (id, email, nome)
  VALUES (NEW.id, NEW.email, nullif(NEW.raw_user_meta_data ->> 'nome', ''))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_novo_login();

-- RLS
ALTER TABLE public.papeis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS papeis_select ON public.papeis;
CREATE POLICY papeis_select ON public.papeis FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS papeis_admin_escreve ON public.papeis;
CREATE POLICY papeis_admin_escreve ON public.papeis FOR ALL TO authenticated
  USING (public.get_my_role() = 'admin' AND NOT is_system)
  WITH CHECK (public.get_my_role() = 'admin' AND NOT is_system);

DROP POLICY IF EXISTS usuarios_select ON public.usuarios;
CREATE POLICY usuarios_select ON public.usuarios FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.get_my_role() = 'admin');

DROP POLICY IF EXISTS usuarios_admin_atualiza ON public.usuarios;
CREATE POLICY usuarios_admin_atualiza ON public.usuarios FOR UPDATE TO authenticated
  USING (public.get_my_role() = 'admin')
  WITH CHECK (public.get_my_role() = 'admin');

-- Cada pessoa edita só o próprio nome (coluna a coluna: papel e ativo ficam só com o admin).
DROP POLICY IF EXISTS usuarios_atualiza_proprio ON public.usuarios;
CREATE POLICY usuarios_atualiza_proprio ON public.usuarios FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

REVOKE ALL ON public.papeis, public.usuarios FROM anon, authenticated;
GRANT SELECT ON public.papeis, public.usuarios TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.papeis TO authenticated;       -- RLS limita ao admin
GRANT UPDATE (nome) ON public.usuarios TO authenticated;              -- próprio nome
-- O admin troca papel/ativo pela rota de servidor (chave de serviço) ou por função dedicada (fase 4).
