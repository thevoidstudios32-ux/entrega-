-- =============================================================================
-- entregaí · 0010 · RPCs exclusivas do service role (jobs agendados)
-- O schema "private" não é exposto pela API; estes wrappers em "public" só
-- podem ser executados pelo service_role (Edge Functions / pg_cron).
-- =============================================================================

create or replace function public.run_retention()
returns table (photo_path text)
language sql
security definer
set search_path = ''
as $$
  select r.photo_path from private.apply_retention() r;
$$;

revoke all on function public.run_retention() from public, anon, authenticated;
grant execute on function public.run_retention() to service_role;

-- Marca o resultado de envio de uma notificação externa (e-mail etc.).
create or replace function public.mark_notification_result(
  p_id uuid,
  p_status public.notification_status,
  p_provider text default null,
  p_provider_message_id text default null,
  p_error text default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notification_logs
     set status = p_status,
         provider = left(p_provider, 40),
         provider_message_id = left(p_provider_message_id, 200),
         error = left(p_error, 1000),
         attempts = attempts + 1,
         sent_at = case when p_status = 'SENT' then now() else sent_at end
   where id = p_id and channel <> 'IN_APP';
$$;

revoke all on function public.mark_notification_result(uuid, public.notification_status, text, text, text) from public, anon, authenticated;
grant execute on function public.mark_notification_result(uuid, public.notification_status, text, text, text) to service_role;
