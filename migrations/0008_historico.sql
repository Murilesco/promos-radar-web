-- 0008 — Histórico (trilha de auditoria): quem mudou o quê e quando, em cada tabela que ligar o gatilho.
-- Só acrescenta: ninguém (nem admin) edita ou apaga linhas do histórico pelo app. O gatilho grava só os campos que mudaram.
-- Ligar numa tabela nova:  CREATE TRIGGER x_auditar AFTER INSERT OR UPDATE OR DELETE ON public.x
--                          FOR EACH ROW EXECUTE FUNCTION public.fn_auditar('<modulo>');   (ver docs/guias/historico-e-anexos.md)

CREATE TABLE IF NOT EXISTS public.audit_log (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  em          timestamptz NOT NULL DEFAULT now(),
  usuario_id  uuid,                         -- sem FK de propósito: o histórico sobrevive à exclusão do usuário
  modulo      text NOT NULL,
  tabela      text NOT NULL,
  registro_id uuid,                         -- nulo em tabelas sem coluna id
  acao        text NOT NULL CHECK (acao IN ('criou', 'alterou', 'apagou')),
  mudancas    jsonb NOT NULL DEFAULT '{}'::jsonb   -- {"campo": {"de": ..., "para": ...}}
);
CREATE INDEX IF NOT EXISTS audit_log_registro_idx ON public.audit_log (tabela, registro_id, em DESC);
CREATE INDEX IF NOT EXISTS audit_log_modulo_idx ON public.audit_log (modulo, em DESC);

ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS audit_log_select ON public.audit_log;
CREATE POLICY audit_log_select ON public.audit_log FOR SELECT TO authenticated USING (public.fn_tem_permissao(modulo, 'ver'));
REVOKE ALL ON public.audit_log FROM anon, authenticated;
GRANT SELECT ON public.audit_log TO authenticated;

CREATE OR REPLACE FUNCTION public.fn_auditar() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_novo jsonb;
  v_velho jsonb;
  v_mud jsonb := '{}'::jsonb;
  v_acao text;
  v_reg uuid;
  k text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_novo := to_jsonb(NEW); v_acao := 'criou';
    SELECT coalesce(jsonb_object_agg(key, jsonb_build_object('de', NULL, 'para', value)), '{}'::jsonb) INTO v_mud FROM jsonb_each(v_novo);
    v_reg := nullif(v_novo ->> 'id', '')::uuid;
  ELSIF TG_OP = 'UPDATE' THEN
    v_novo := to_jsonb(NEW); v_velho := to_jsonb(OLD); v_acao := 'alterou';
    FOR k IN SELECT jsonb_object_keys(v_novo) LOOP
      IF k <> 'updated_at' AND v_novo -> k IS DISTINCT FROM v_velho -> k THEN
        v_mud := v_mud || jsonb_build_object(k, jsonb_build_object('de', v_velho -> k, 'para', v_novo -> k));
      END IF;
    END LOOP;
    IF v_mud = '{}'::jsonb THEN RETURN NEW; END IF;   -- nada relevante mudou
    v_reg := nullif(v_novo ->> 'id', '')::uuid;
  ELSE
    v_velho := to_jsonb(OLD); v_acao := 'apagou';
    SELECT coalesce(jsonb_object_agg(key, jsonb_build_object('de', value, 'para', NULL)), '{}'::jsonb) INTO v_mud FROM jsonb_each(v_velho);
    v_reg := nullif(v_velho ->> 'id', '')::uuid;
  END IF;
  -- nunca guarda segredos que por acaso existam na linha
  v_mud := v_mud - 'senha' - 'password' - 'token' - 'secret';
  INSERT INTO public.audit_log (usuario_id, modulo, tabela, registro_id, acao, mudancas)
  VALUES (auth.uid(), TG_ARGV[0], TG_TABLE_NAME, v_reg, v_acao, v_mud);
  RETURN coalesce(NEW, OLD);
END
$$;
REVOKE ALL ON FUNCTION public.fn_auditar() FROM PUBLIC;

DROP TRIGGER IF EXISTS itens_auditar ON public.itens;
CREATE TRIGGER itens_auditar AFTER INSERT OR UPDATE OR DELETE ON public.itens FOR EACH ROW EXECUTE FUNCTION public.fn_auditar('cadastros');
DROP TRIGGER IF EXISTS usuarios_auditar ON public.usuarios;
CREATE TRIGGER usuarios_auditar AFTER UPDATE OR DELETE ON public.usuarios FOR EACH ROW EXECUTE FUNCTION public.fn_auditar('usuarios');
DROP TRIGGER IF EXISTS permissoes_auditar ON public.permissoes;
CREATE TRIGGER permissoes_auditar AFTER INSERT OR DELETE ON public.permissoes FOR EACH ROW EXECUTE FUNCTION public.fn_auditar('permissoes');
