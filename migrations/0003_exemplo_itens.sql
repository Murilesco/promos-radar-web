-- 0003 — cadastro de demonstração «itens» (para a Grade de cadastros). Pode ser apagado num projeto real:
-- copie este arquivo como ponto de partida para a primeira entidade do seu projeto.
-- Convenções que toda entidade segue:
--   · uuid como chave; created_at/updated_at; created_by (quem criou);
--   · deleted_at (lixeira: nulo = ativo) — a Grade esconde as linhas com deleted_at preenchido;
--   · RLS ligada, políticas explícitas, GRANT só do necessário.

CREATE TABLE IF NOT EXISTS public.itens (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome       text NOT NULL CHECK (length(btrim(nome)) BETWEEN 1 AND 120),
  categoria  text,
  status     text NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo', 'inativo')),
  quantidade integer NOT NULL DEFAULT 0 CHECK (quantidade >= 0),
  preco      numeric(12, 2) CHECK (preco IS NULL OR preco >= 0),
  observacao text,
  created_by uuid DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS itens_nome_idx ON public.itens (lower(nome));
CREATE INDEX IF NOT EXISTS itens_status_idx ON public.itens (status) WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS itens_set_updated_at ON public.itens;
CREATE TRIGGER itens_set_updated_at BEFORE UPDATE ON public.itens
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.itens ENABLE ROW LEVEL SECURITY;

-- Quem tem papel ativo lê e grava; só admin apaga de vez.
-- (A fase de permissões troca estas regras por fn_tem_permissao('cadastros', ação).)
DROP POLICY IF EXISTS itens_select ON public.itens;
CREATE POLICY itens_select ON public.itens FOR SELECT TO authenticated USING (public.get_my_role() IS NOT NULL);
DROP POLICY IF EXISTS itens_insert ON public.itens;
CREATE POLICY itens_insert ON public.itens FOR INSERT TO authenticated WITH CHECK (public.get_my_role() IS NOT NULL);
DROP POLICY IF EXISTS itens_update ON public.itens;
CREATE POLICY itens_update ON public.itens FOR UPDATE TO authenticated
  USING (public.get_my_role() IS NOT NULL) WITH CHECK (public.get_my_role() IS NOT NULL);
DROP POLICY IF EXISTS itens_delete ON public.itens;
CREATE POLICY itens_delete ON public.itens FOR DELETE TO authenticated USING (public.get_my_role() = 'admin');

REVOKE ALL ON public.itens FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.itens TO authenticated;
