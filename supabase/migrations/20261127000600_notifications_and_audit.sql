-- =============================================================================
-- entregaí · 0006 · Notificações (fila/log) e auditoria
--
-- MVP:
--  * IN_APP: registrada diretamente como SENT (a entrega é a própria leitura
--    no sistema).
--  * EMAIL: registrada como PENDING apenas se o condomínio habilitar
--    "email_notifications_enabled". O envio real é feito pela Edge Function
--    "send-notifications", que exige um provedor configurado (RESEND_API_KEY).
--    Sem provedor, nada é enviado e a fila permanece PENDING.
-- =============================================================================

create or replace function private.enqueue_package_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_condo public.condominiums;
  v_type public.notification_type;
  v_title text;
  v_body text;
  v_label text;
  v_email_enabled boolean;
begin
  if tg_op = 'INSERT' then
    v_type := 'PACKAGE_RECEIVED';
  elsif new.status is distinct from old.status and new.status = 'DELIVERED' then
    v_type := 'PACKAGE_DELIVERED';
  elsif new.status is distinct from old.status and new.status = 'INCIDENT' then
    v_type := 'PACKAGE_INCIDENT';
  else
    return new;
  end if;

  select * into v_condo from public.condominiums where id = new.condominium_id;
  v_email_enabled := coalesce((v_condo.settings ->> 'email_notifications_enabled')::boolean, false);
  v_label := 'Encomenda #' || lpad(new.package_number::text, 4, '0') || ' (' || new.carrier || ')';

  if v_type = 'PACKAGE_RECEIVED' then
    v_title := 'Chegou uma encomenda para você';
    v_body := v_label || ' recebida na portaria em '
      || to_char(new.received_at at time zone v_condo.timezone, 'DD/MM/YYYY "às" HH24:MI')
      || '. Para retirar, apresente o QR Code ou o PIN gerado no entregaí.';
  elsif v_type = 'PACKAGE_DELIVERED' then
    v_title := 'Encomenda retirada';
    v_body := v_label || ' foi retirada por ' || coalesce(new.delivered_to_name, 'pessoa autorizada')
      || ' em ' || to_char(new.delivered_at at time zone v_condo.timezone, 'DD/MM/YYYY "às" HH24:MI') || '.';
  else
    v_title := 'Ocorrência registrada na sua encomenda';
    v_body := v_label || ' teve uma ocorrência registrada pela portaria. Procure a administração.';
  end if;

  -- In-app: moradores com conta.
  insert into public.notification_logs (
    condominium_id, package_id, recipient_user_id, recipient_resident_id,
    channel, type, title, body, status, sent_at
  )
  select new.condominium_id, new.id, ur.user_id, ur.id, 'IN_APP', v_type, v_title, v_body, 'SENT', now()
  from public.unit_residents ur
  where ur.unit_id = new.unit_id and ur.active and ur.notifications_enabled and ur.user_id is not null;

  -- E-mail: somente se habilitado no condomínio (fila para a Edge Function).
  if v_email_enabled then
    insert into public.notification_logs (
      condominium_id, package_id, recipient_user_id, recipient_resident_id,
      channel, type, title, body, status
    )
    select new.condominium_id, new.id, ur.user_id, ur.id, 'EMAIL', v_type, v_title, v_body, 'PENDING'
    from public.unit_residents ur
    where ur.unit_id = new.unit_id and ur.active and ur.notifications_enabled and ur.email is not null;
  end if;

  return new;
end;
$$;

create trigger packages_notify_insert
  after insert on public.packages
  for each row execute function private.enqueue_package_notifications();

create trigger packages_notify_update
  after update of status on public.packages
  for each row execute function private.enqueue_package_notifications();

-- Marca todas as notificações in-app do usuário como lidas.
create or replace function public.mark_all_notifications_read()
returns integer
language sql
security invoker
set search_path = ''
as $$
  with updated as (
    update public.notification_logs
       set read_at = now()
     where recipient_user_id = (select auth.uid())
       and channel = 'IN_APP'
       and read_at is null
    returning 1
  )
  select count(*)::integer from updated;
$$;
revoke all on function public.mark_all_notifications_read() from public, anon;
grant execute on function public.mark_all_notifications_read() to authenticated;

-- ---------------------------------------------------------------- auditoria
-- Registra QUEM alterou O QUÊ. Por minimização (LGPD), guarda apenas os nomes
-- das colunas alteradas, não os valores pessoais.
create or replace function private.audit_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_changed jsonb;
  v_condo uuid;
begin
  if tg_op = 'UPDATE' then
    select coalesce(jsonb_agg(k.key order by k.key), '[]'::jsonb) into v_changed
    from jsonb_each(v_new) k
    where k.key not in ('updated_at') and k.value is distinct from v_old -> k.key;
    if jsonb_array_length(v_changed) = 0 then
      return new;
    end if;
  end if;

  v_condo := case when tg_table_name = 'condominiums' then (v_row ->> 'id')::uuid
                  else (v_row ->> 'condominium_id')::uuid end;

  insert into public.audit_logs (condominium_id, actor_id, action, entity, entity_id, data)
  values (
    v_condo,
    (select auth.uid()),
    tg_op,
    tg_table_name,
    (v_row ->> 'id')::uuid,
    jsonb_strip_nulls(jsonb_build_object(
      'changed', v_changed,
      'role', v_row ->> 'role',
      'status', v_row ->> 'status'
    ))
  );
  return coalesce(new, old);
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['condominiums', 'memberships', 'unit_residents', 'buildings', 'units', 'storage_locations'] loop
    execute format(
      'create trigger audit_row after insert or update or delete on public.%I for each row execute function private.audit_row()',
      t
    );
  end loop;
end;
$$;
