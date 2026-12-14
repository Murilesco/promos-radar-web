-- 0004 — ações administrativas sobre usuários: trocar papel e bloquear/ativar.
-- Pelo token do usuário só dá para editar o próprio nome (GRANT por coluna, migration 0002).
-- Papel e «ativo» mudam SÓ por estas funções, que conferem se quem pede é administrador e protegem
-- o sistema de ficar sem administrador.

CREATE OR REPLACE FUNCTION public.admin_definir_papel(p_usuario uuid, p_papel text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_atual text;
BEGIN
  IF public.get_my_role() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Sem permissão.' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.papeis WHERE codigo = p_papel) THEN
    RAISE EXCEPTION 'Papel inexistente: %', p_papel USING ERRCODE = '22023';
  END IF;
  SELECT papel INTO v_atual FROM public.usuarios WHERE id = p_usuario FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Usuário não encontrado.' USING ERRCODE = 'P0002';
  END IF;
  IF v_atual = 'admin' AND p_papel <> 'admin'
     AND (SELECT count(*) FROM public.usuarios WHERE papel = 'admin' AND ativo) <= 1 THEN
    RAISE EXCEPTION 'O sistema precisa de pelo menos um administrador ativo.' USING ERRCODE = '23514';
  END IF;
  UPDATE public.usuarios SET papel = p_papel WHERE id = p_usuario;
END
$$;

CREATE OR REPLACE FUNCTION public.admin_definir_ativo(p_usuario uuid, p_ativo boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_papel text;
BEGIN
  IF public.get_my_role() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Sem permissão.' USING ERRCODE = '42501';
  END IF;
  IF NOT p_ativo AND p_usuario = auth.uid() THEN
    RAISE EXCEPTION 'Você não pode bloquear a si mesmo.' USING ERRCODE = '23514';
  END IF;
  SELECT papel INTO v_papel FROM public.usuarios WHERE id = p_usuario FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Usuário não encontrado.' USING ERRCODE = 'P0002';
  END IF;
  IF NOT p_ativo AND v_papel = 'admin'
     AND (SELECT count(*) FROM public.usuarios WHERE papel = 'admin' AND ativo) <= 1 THEN
    RAISE EXCEPTION 'O sistema precisa de pelo menos um administrador ativo.' USING ERRCODE = '23514';
  END IF;
  UPDATE public.usuarios SET ativo = p_ativo WHERE id = p_usuario;
END
$$;

REVOKE ALL ON FUNCTION public.admin_definir_papel(uuid, text), public.admin_definir_ativo(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_definir_papel(uuid, text), public.admin_definir_ativo(uuid, boolean) TO authenticated;
