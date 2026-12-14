-- 0007 — (a) filtros salvos da Grade (cada pessoa vê só os seus); (b) «movimentos» de itens, subitem de demonstração.

CREATE TABLE IF NOT EXISTS public.filtros_salvos (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  entidade   text NOT NULL CHECK (entidade ~ '^[a-z][a-z0-9_]{1,62}$'),
  nome       text NOT NULL CHECK (length(btrim(nome)) BETWEEN 1 AND 60),
  consulta   text NOT NULL CHECK (length(consulta) <= 2000),   -- o mesmo texto do endereço da Grade (revalidado ao aplicar)
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS filtros_salvos_nome_uniq ON public.filtros_salvos (user_id, entidade, lower(nome));

ALTER TABLE public.filtros_salvos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS filtros_salvos_proprio ON public.filtros_salvos;
CREATE POLICY filtros_salvos_proprio ON public.filtros_salvos FOR ALL TO authenticated
  USING (user_id = auth.uid() AND public.get_my_role() IS NOT NULL)
  WITH CHECK (user_id = auth.uid() AND public.get_my_role() IS NOT NULL);
REVOKE ALL ON public.filtros_salvos FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.filtros_salvos TO authenticated;

CREATE TABLE IF NOT EXISTS public.itens_movimentos (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id    uuid NOT NULL REFERENCES public.itens (id) ON DELETE CASCADE,
  tipo       text NOT NULL CHECK (tipo IN ('entrada', 'saida')),
  quantidade integer NOT NULL CHECK (quantidade > 0),
  observacao text,
  created_by uuid DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS itens_movimentos_item_idx ON public.itens_movimentos (item_id, created_at DESC);

ALTER TABLE public.itens_movimentos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS itens_mov_select ON public.itens_movimentos;
CREATE POLICY itens_mov_select ON public.itens_movimentos FOR SELECT TO authenticated USING (public.fn_tem_permissao('cadastros', 'ver'));
DROP POLICY IF EXISTS itens_mov_insert ON public.itens_movimentos;
CREATE POLICY itens_mov_insert ON public.itens_movimentos FOR INSERT TO authenticated WITH CHECK (public.fn_tem_permissao('cadastros', 'editar'));
REVOKE ALL ON public.itens_movimentos FROM anon, authenticated;
GRANT SELECT, INSERT ON public.itens_movimentos TO authenticated;
