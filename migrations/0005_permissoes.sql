-- 0005 — permissões por módulo e ação (ver / criar / editar / excluir), por papel.
-- Administrador sempre pode tudo (não depende de linhas). Módulo novo = linha em `modulos` + linhas em
-- `permissoes` (ver docs/guias/novo-modulo.md). Políticas das tabelas usam fn_tem_permissao.

CREATE TABLE IF NOT EXISTS public.modulos (
  codigo text PRIMARY KEY CHECK (codigo ~ '^[a-z][a-z0-9_]{1,39}$'),
  rotulo text NOT NULL,
  ordem  integer NOT NULL DEFAULT 100
);

CREATE TABLE IF NOT EXISTS public.permissoes (
  papel  text NOT NULL REFERENCES public.papeis (codigo) ON DELETE CASCADE ON UPDATE CASCADE,
  modulo text NOT NULL REFERENCES public.modulos (codigo) ON DELETE CASCADE,
  acao   text NOT NULL CHECK (acao IN ('ver', 'criar', 'editar', 'excluir')),
  PRIMARY KEY (papel, modulo, acao)
);

INSERT INTO public.modulos (codigo, rotulo, ordem) VALUES
  ('cadastros', 'Cadastros (itens)', 10),
  ('usuarios', 'Usuários', 20),
  ('permissoes', 'Permissões', 30)
ON CONFLICT (codigo) DO NOTHING;

-- Papel «usuario» começa vendo e editando cadastros (o administrador libera mais pela tela).
INSERT INTO public.permissoes (papel, modulo, acao) VALUES
  ('usuario', 'cadastros', 'ver'), ('usuario', 'cadastros', 'criar'), ('usuario', 'cadastros', 'editar')
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.fn_tem_permissao(p_modulo text, p_acao text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE
    WHEN public.get_my_role() IS NULL THEN false
    WHEN public.get_my_role() = 'admin' THEN true
    ELSE EXISTS (SELECT 1 FROM public.permissoes WHERE papel = public.get_my_role() AND modulo = p_modulo AND acao = p_acao)
  END
$$;
REVOKE ALL ON FUNCTION public.fn_tem_permissao(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_tem_permissao(text, text) TO authenticated;

ALTER TABLE public.modulos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissoes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS modulos_select ON public.modulos;
CREATE POLICY modulos_select ON public.modulos FOR SELECT TO authenticated USING (public.get_my_role() IS NOT NULL);
-- Cada um enxerga as permissões do próprio papel (para montar o menu); admin enxerga e altera todas.
DROP POLICY IF EXISTS permissoes_select ON public.permissoes;
CREATE POLICY permissoes_select ON public.permissoes FOR SELECT TO authenticated
  USING (public.get_my_role() = 'admin' OR papel = public.get_my_role());
DROP POLICY IF EXISTS permissoes_admin ON public.permissoes;
CREATE POLICY permissoes_admin ON public.permissoes FOR ALL TO authenticated
  USING (public.get_my_role() = 'admin') WITH CHECK (public.get_my_role() = 'admin');

REVOKE ALL ON public.modulos, public.permissoes FROM anon, authenticated;
GRANT SELECT ON public.modulos TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.permissoes TO authenticated;

-- Troca as regras provisórias de «itens» (0003) pelas permissões do módulo «cadastros».
DROP POLICY IF EXISTS itens_select ON public.itens;
CREATE POLICY itens_select ON public.itens FOR SELECT TO authenticated USING (public.fn_tem_permissao('cadastros', 'ver'));
DROP POLICY IF EXISTS itens_insert ON public.itens;
CREATE POLICY itens_insert ON public.itens FOR INSERT TO authenticated WITH CHECK (public.fn_tem_permissao('cadastros', 'criar'));
DROP POLICY IF EXISTS itens_update ON public.itens;
CREATE POLICY itens_update ON public.itens FOR UPDATE TO authenticated
  USING (public.fn_tem_permissao('cadastros', 'editar')) WITH CHECK (public.fn_tem_permissao('cadastros', 'editar'));
DROP POLICY IF EXISTS itens_delete ON public.itens;
CREATE POLICY itens_delete ON public.itens FOR DELETE TO authenticated USING (public.fn_tem_permissao('cadastros', 'excluir'));
