-- 0009 — Anexos (arquivos ligados a um registro). Os bytes ficam em disco/volume do servidor (rotas /api/anexos,
-- ver docs/decisoes/005-anexos-em-disco.md); aqui ficam os METADADOS e as regras de acesso (RLS).
-- Entidade nova aceita anexos com uma linha em `anexos_catalogo` (módulo dono das permissões).

CREATE TABLE IF NOT EXISTS public.anexos_catalogo (
  tabela text PRIMARY KEY CHECK (tabela ~ '^[a-z][a-z0-9_]{1,62}$'),
  modulo text NOT NULL REFERENCES public.modulos (codigo) ON DELETE CASCADE
);
INSERT INTO public.anexos_catalogo (tabela, modulo) VALUES ('itens', 'cadastros') ON CONFLICT (tabela) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.anexos (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tabela        text NOT NULL REFERENCES public.anexos_catalogo (tabela) ON DELETE CASCADE,
  registro_id   uuid NOT NULL,
  nome_original text NOT NULL CHECK (length(nome_original) BETWEEN 1 AND 200),
  mime          text NOT NULL CHECK (length(mime) BETWEEN 3 AND 100),
  tamanho       integer NOT NULL CHECK (tamanho > 0 AND tamanho <= 10485760),   -- até 10 MB
  created_by    uuid DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anexos_registro_idx ON public.anexos (tabela, registro_id, created_at DESC);

ALTER TABLE public.anexos_catalogo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.anexos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS anexos_catalogo_select ON public.anexos_catalogo;
CREATE POLICY anexos_catalogo_select ON public.anexos_catalogo FOR SELECT TO authenticated USING (public.get_my_role() IS NOT NULL);

DROP POLICY IF EXISTS anexos_select ON public.anexos;
CREATE POLICY anexos_select ON public.anexos FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.anexos_catalogo c WHERE c.tabela = anexos.tabela AND public.fn_tem_permissao(c.modulo, 'ver')));
DROP POLICY IF EXISTS anexos_insert ON public.anexos;
CREATE POLICY anexos_insert ON public.anexos FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM public.anexos_catalogo c WHERE c.tabela = anexos.tabela AND public.fn_tem_permissao(c.modulo, 'editar')));
DROP POLICY IF EXISTS anexos_delete ON public.anexos;
CREATE POLICY anexos_delete ON public.anexos FOR DELETE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.anexos_catalogo c WHERE c.tabela = anexos.tabela AND public.fn_tem_permissao(c.modulo, 'editar')));

REVOKE ALL ON public.anexos, public.anexos_catalogo FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.anexos TO authenticated;
GRANT SELECT ON public.anexos_catalogo TO authenticated;

DROP TRIGGER IF EXISTS anexos_auditar ON public.anexos;
CREATE TRIGGER anexos_auditar AFTER INSERT OR DELETE ON public.anexos FOR EACH ROW EXECUTE FUNCTION public.fn_auditar('cadastros');
