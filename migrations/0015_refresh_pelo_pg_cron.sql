-- 0015 — a vista do catálogo e o vocabulário da busca passam a ser atualizados pelo próprio banco (pg_cron).
-- Antes: o pipeline Python chamava refresh_catalogo_view() pela API a cada 2 h; com 880 mil ofertas o REFRESH leva
-- ~24 s e as chamadas pela API morrem em 8 s (statement_timeout do papel authenticator), então a vista parava de
-- atualizar (22/12/2026). O pg_cron roda dentro do banco, como postgres, sem esse limite.
-- Horários em UTC (Brasília = UTC−3):
--   · vista do catálogo: a cada 2 h, no minuto 10 (depois do pipeline diurno, que roda nas horas pares às :00);
--   · vocabulário da busca: todo dia às 09:30 UTC (06:30 de Brasília), depois do robô da madrugada.
-- cron.schedule com nome substitui o agendamento de mesmo nome: idempotente.

DO $migracao$
BEGIN
  IF to_regclass('public.busca_vocabulario') IS NULL THEN
    RAISE NOTICE '0015: sem a vista do catálogo/vocabulário (banco de teste); nada a agendar';
    RETURN;
  END IF;

  EXECUTE 'CREATE EXTENSION IF NOT EXISTS pg_cron';
  PERFORM cron.schedule('promos_refresh_catalogo', '10 */2 * * *', 'SELECT public.refresh_catalogo_view()');
  PERFORM cron.schedule('promos_refresh_vocabulario', '30 9 * * *', 'SELECT public.refresh_busca_vocabulario()');
END
$migracao$;
