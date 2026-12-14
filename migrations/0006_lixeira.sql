-- 0006 — Lixeira genérica. «Excluir» no sistema = mover para a lixeira (deleted_at); só o administrador apaga de vez.
-- Entidade nova entra na lixeira com UMA linha em `lixeira_catalogo` (ver docs/guias/lixeira.md).
-- As funções abaixo são o ÚNICO caminho que mexe em deleted_at: o gatilho fn_guard_deleted_at barra o resto.

CREATE TABLE IF NOT EXISTS public.lixeira_catalogo (
  tabela     text PRIMARY KEY CHECK (tabela ~ '^[a-z][a-z0-9_]{1,62}$'),
  modulo     text NOT NULL REFERENCES public.modulos (codigo) ON DELETE CASCADE,
  rotulo     text NOT NULL,             -- «Itens»
  coluna_nome text NOT NULL DEFAULT 'nome' CHECK (coluna_nome ~ '^[a-z][a-z0-9_]{0,62}$')
);
INSERT INTO public.lixeira_catalogo (tabela, modulo, rotulo, coluna_nome) VALUES ('itens', 'cadastros', 'Itens', 'nome')
ON CONFLICT (tabela) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.lixeira (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tabela      text NOT NULL REFERENCES public.lixeira_catalogo (tabela) ON DELETE CASCADE,
  registro_id uuid NOT NULL,
  nome        text,
  motivo      text,
  excluido_por uuid DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE SET NULL,
  excluido_em timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS lixeira_registro_uniq ON public.lixeira (tabela, registro_id);

ALTER TABLE public.lixeira_catalogo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lixeira ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS lixeira_catalogo_select ON public.lixeira_catalogo;
CREATE POLICY lixeira_catalogo_select ON public.lixeira_catalogo FOR SELECT TO authenticated USING (public.get_my_role() IS NOT NULL);
-- Vê a lixeira de uma entidade quem pode «excluir» no módulo dela.
DROP POLICY IF EXISTS lixeira_select ON public.lixeira;
CREATE POLICY lixeira_select ON public.lixeira FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.lixeira_catalogo c WHERE c.tabela = lixeira.tabela AND public.fn_tem_permissao(c.modulo, 'excluir')));
REVOKE ALL ON public.lixeira, public.lixeira_catalogo FROM anon, authenticated;
GRANT SELECT ON public.lixeira, public.lixeira_catalogo TO authenticated;

-- Gatilho: deleted_at só muda dentro das funções da lixeira (que ligam a chave app.lixeira).
CREATE OR REPLACE FUNCTION public.fn_guard_deleted_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.deleted_at IS DISTINCT FROM OLD.deleted_at AND coalesce(current_setting('app.lixeira', true), '') <> 'on' THEN
    RAISE EXCEPTION 'Use a lixeira para excluir ou restaurar.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$$;
DROP TRIGGER IF EXISTS itens_guard_deleted_at ON public.itens;
CREATE TRIGGER itens_guard_deleted_at BEFORE UPDATE ON public.itens FOR EACH ROW EXECUTE FUNCTION public.fn_guard_deleted_at();

CREATE OR REPLACE FUNCTION public.fn_lixeira_enviar(p_tabela text, p_id uuid, p_motivo text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  c public.lixeira_catalogo%ROWTYPE;
  v_nome text;
  v_n integer;
BEGIN
  SELECT * INTO c FROM public.lixeira_catalogo WHERE tabela = p_tabela;
  IF NOT FOUND THEN RAISE EXCEPTION 'Entidade fora do catálogo da lixeira.' USING ERRCODE = '22023'; END IF;
  IF NOT public.fn_tem_permissao(c.modulo, 'excluir') THEN RAISE EXCEPTION 'Sem permissão.' USING ERRCODE = '42501'; END IF;
  PERFORM set_config('app.lixeira', 'on', true);
  EXECUTE format('UPDATE public.%I SET deleted_at = now() WHERE id = $1 AND deleted_at IS NULL RETURNING %I::text', p_tabela, c.coluna_nome)
    INTO v_nome USING p_id;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  PERFORM set_config('app.lixeira', 'off', true);
  IF v_n = 0 THEN RAISE EXCEPTION 'Registro não encontrado ou já está na lixeira.' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO public.lixeira (tabela, registro_id, nome, motivo, excluido_por)
  VALUES (p_tabela, p_id, v_nome, nullif(btrim(p_motivo), ''), auth.uid())
  ON CONFLICT (tabela, registro_id) DO UPDATE SET nome = EXCLUDED.nome, motivo = EXCLUDED.motivo, excluido_por = EXCLUDED.excluido_por, excluido_em = now();
END
$$;

CREATE OR REPLACE FUNCTION public.fn_lixeira_restaurar(p_tabela text, p_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  c public.lixeira_catalogo%ROWTYPE;
  v_n integer;
BEGIN
  SELECT * INTO c FROM public.lixeira_catalogo WHERE tabela = p_tabela;
  IF NOT FOUND THEN RAISE EXCEPTION 'Entidade fora do catálogo da lixeira.' USING ERRCODE = '22023'; END IF;
  IF NOT public.fn_tem_permissao(c.modulo, 'excluir') THEN RAISE EXCEPTION 'Sem permissão.' USING ERRCODE = '42501'; END IF;
  PERFORM set_config('app.lixeira', 'on', true);
  EXECUTE format('UPDATE public.%I SET deleted_at = NULL WHERE id = $1 AND deleted_at IS NOT NULL', p_tabela) USING p_id;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  PERFORM set_config('app.lixeira', 'off', true);
  IF v_n = 0 THEN RAISE EXCEPTION 'Registro não está na lixeira.' USING ERRCODE = 'P0002'; END IF;
  DELETE FROM public.lixeira WHERE tabela = p_tabela AND registro_id = p_id;
END
$$;

CREATE OR REPLACE FUNCTION public.fn_lixeira_apagar_de_vez(p_tabela text, p_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_n integer;
BEGIN
  IF public.get_my_role() IS DISTINCT FROM 'admin' THEN RAISE EXCEPTION 'Só administrador apaga de vez.' USING ERRCODE = '42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.lixeira_catalogo WHERE tabela = p_tabela) THEN
    RAISE EXCEPTION 'Entidade fora do catálogo da lixeira.' USING ERRCODE = '22023';
  END IF;
  EXECUTE format('DELETE FROM public.%I WHERE id = $1 AND deleted_at IS NOT NULL', p_tabela) USING p_id;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF v_n = 0 THEN RAISE EXCEPTION 'Registro não está na lixeira.' USING ERRCODE = 'P0002'; END IF;
  DELETE FROM public.lixeira WHERE tabela = p_tabela AND registro_id = p_id;
END
$$;

REVOKE ALL ON FUNCTION public.fn_lixeira_enviar(text, uuid, text), public.fn_lixeira_restaurar(text, uuid), public.fn_lixeira_apagar_de_vez(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_lixeira_enviar(text, uuid, text), public.fn_lixeira_restaurar(text, uuid), public.fn_lixeira_apagar_de_vez(text, uuid) TO authenticated;

-- Apagar de vez direto na tabela passa a ser só do administrador (o caminho normal é a lixeira).
DROP POLICY IF EXISTS itens_delete ON public.itens;
CREATE POLICY itens_delete ON public.itens FOR DELETE TO authenticated USING (public.get_my_role() = 'admin' AND deleted_at IS NOT NULL);
