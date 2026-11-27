-- =============================================================================
-- entregaí · 0008 · Retenção de dados (LGPD)
--
-- private.apply_retention() deve ser executada periodicamente pelo service role
-- (ex.: pg_cron diário ou Edge Function agendada). Ela:
--   1. expira códigos de retirada vencidos;
--   2. anonimiza encomendas finalizadas além do prazo do condomínio;
--   3. remove notificações antigas;
--   4. remove autorizações de retirada finalizadas antigas.
-- Retorna os caminhos de fotos que devem ser apagados do Storage (a remoção
-- de objetos deve ser feita pela Storage API, não por SQL).
-- =============================================================================

create or replace function private.apply_retention()
returns table (photo_path text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.pickup_authorizations
     set status = 'EXPIRED'
   where status = 'ACTIVE' and expires_at <= now();

  perform set_config('entregai.maintenance', 'on', true);

  return query
  with targets as (
    select p.id, p.photo_path as old_photo
    from public.packages p
    join public.condominiums c on c.id = p.condominium_id
    where p.status in ('DELIVERED', 'RETURNED')
      and p.anonymized_at is null
      and p.closed_at < now() - make_interval(days => coalesce((c.settings ->> 'retention_days_delivered')::integer, 365))
    for update of p
  ), anonymized as (
    update public.packages p
       set recipient_name = 'Dados anonimizados',
           recipient_resident_id = null,
           delivered_to_name = case when p.delivered_to_name is null then null else 'Dados anonimizados' end,
           tracking_code = null,
           description = null,
           notes = null,
           photo_path = null,
           anonymized_at = now()
      from targets t
     where p.id = t.id
    returning t.old_photo
  )
  select a.old_photo from anonymized a where a.old_photo is not null;

  perform set_config('entregai.maintenance', '', true);

  delete from public.notification_logs n
   using public.condominiums c
   where c.id = n.condominium_id
     and n.created_at < now() - make_interval(days => coalesce((c.settings ->> 'retention_days_notifications')::integer, 180));

  delete from public.pickup_authorizations
   where status <> 'ACTIVE' and updated_at < now() - interval '90 days';
end;
$$;

revoke all on function private.apply_retention() from public, anon, authenticated;
grant execute on function private.apply_retention() to service_role;
