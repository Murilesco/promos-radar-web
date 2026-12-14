-- 0010 — chamados: qualquer pessoa logada abre um chamado (problema, sugestão, dúvida) de qualquer página.
-- A página e o aparelho vão junto, sozinhos. Quem abriu vê os PRÓPRIOS chamados; quem tem o módulo
-- «chamados» (o administrador sempre) vê todos e responde. Guia: docs/guias/chamados.md
--   · o texto de quem abriu nunca muda depois (UPDATE só nas colunas status e resposta);
--   · ninguém apaga chamado (sem política de DELETE): fica o histórico.

INSERT INTO public.modulos (codigo, rotulo, ordem) VALUES ('chamados', 'Chamados (atender)', 40)
ON CONFLICT (codigo) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.chamados (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo       text NOT NULL DEFAULT 'problema' CHECK (tipo IN ('problema', 'sugestao', 'duvida')),
  descricao  text NOT NULL CHECK (length(btrim(descricao)) BETWEEN 3 AND 4000),
  pagina     text NOT NULL CHECK (length(pagina) BETWEEN 1 AND 500),
  contexto   jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(contexto) = 'object' AND length(contexto::text) <= 4000),
  status     text NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto', 'em_andamento', 'resolvido', 'descartado')),
  resposta   text CHECK (resposta IS NULL OR length(resposta) <= 4000),
  created_by uuid DEFAULT auth.uid() REFERENCES public.usuarios (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chamados_status_idx ON public.chamados (status, created_at DESC);
CREATE INDEX IF NOT EXISTS chamados_autor_idx ON public.chamados (created_by, created_at DESC);

DROP TRIGGER IF EXISTS chamados_set_updated_at ON public.chamados;
CREATE TRIGGER chamados_set_updated_at BEFORE UPDATE ON public.chamados
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS chamados_auditar ON public.chamados;
CREATE TRIGGER chamados_auditar AFTER INSERT OR UPDATE ON public.chamados
  FOR EACH ROW EXECUTE FUNCTION public.fn_auditar('chamados');

ALTER TABLE public.chamados ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS chamados_select ON public.chamados;
CREATE POLICY chamados_select ON public.chamados FOR SELECT TO authenticated
  USING (public.get_my_role() IS NOT NULL AND (created_by = auth.uid() OR public.fn_tem_permissao('chamados', 'ver')));
-- Abre em nome próprio, sempre como «aberto» e sem resposta (ninguém abre chamado já respondido).
DROP POLICY IF EXISTS chamados_insert ON public.chamados;
CREATE POLICY chamados_insert ON public.chamados FOR INSERT TO authenticated
  WITH CHECK (public.get_my_role() IS NOT NULL AND created_by = auth.uid() AND status = 'aberto' AND resposta IS NULL);
DROP POLICY IF EXISTS chamados_update ON public.chamados;
CREATE POLICY chamados_update ON public.chamados FOR UPDATE TO authenticated
  USING (public.fn_tem_permissao('chamados', 'editar')) WITH CHECK (public.fn_tem_permissao('chamados', 'editar'));

REVOKE ALL ON public.chamados FROM anon, authenticated;
GRANT SELECT, INSERT ON public.chamados TO authenticated;
GRANT UPDATE (status, resposta) ON public.chamados TO authenticated;
