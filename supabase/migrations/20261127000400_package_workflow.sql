-- =============================================================================
-- entregaí · 0004 · Fluxo de encomendas: numeração, transições e histórico
-- =============================================================================

-- --------------------------------------------------- transições permitidas
create table public.package_status_transitions (
  from_status public.package_status not null,
  to_status public.package_status not null,
  primary key (from_status, to_status),
  check (from_status <> to_status)
);

insert into public.package_status_transitions (from_status, to_status) values
  ('RECEIVED', 'STORED'),
  ('RECEIVED', 'DELIVERED'),
  ('RECEIVED', 'RETURNED'),
  ('RECEIVED', 'INCIDENT'),
  ('STORED', 'DELIVERED'),
  ('STORED', 'RETURNED'),
  ('STORED', 'INCIDENT'),
  ('INCIDENT', 'STORED'),
  ('INCIDENT', 'DELIVERED'),
  ('INCIDENT', 'RETURNED');
-- DELIVERED e RETURNED são estados finais.

alter table public.package_status_transitions enable row level security;
grant select on public.package_status_transitions to authenticated;
create policy transitions_read on public.package_status_transitions
  for select to authenticated using (true);

-- Contexto interno de sessão (definido apenas por funções do próprio banco).
create or replace function private.internal_flag(p_name text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(current_setting('entregai.' || p_name, true), '') = 'on';
$$;

-- ----------------------------------------------------- antes de inserir
create or replace function private.packages_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if new.status not in ('RECEIVED', 'STORED') then
    raise exception 'Uma encomenda nova deve iniciar como RECEIVED ou STORED' using errcode = '23514';
  end if;

  -- Para chamadas autenticadas, o responsável e o horário vêm do servidor.
  if v_uid is not null then
    new.received_by := v_uid;
    new.received_at := now();
  end if;

  new.delivered_at := null;
  new.delivered_by := null;
  new.delivered_to_name := null;
  new.pickup_method := null;
  new.closed_at := null;
  new.anonymized_at := null;

  update public.condominiums
     set package_seq = package_seq + 1
   where id = new.condominium_id
  returning package_seq into new.package_number;

  if new.package_number is null then
    raise exception 'Condomínio inexistente' using errcode = '23503';
  end if;

  return new;
end;
$$;

create trigger packages_before_insert
  before insert on public.packages
  for each row execute function private.packages_before_insert();

-- ----------------------------------------------------- antes de atualizar
create or replace function private.packages_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.condominium_id <> old.condominium_id
     or new.package_number <> old.package_number
     or new.unit_id <> old.unit_id
     or new.building_id <> old.building_id
     or new.received_by <> old.received_by
     or new.received_at <> old.received_at then
    raise exception 'Campos de identificação da encomenda são imutáveis' using errcode = '42501';
  end if;

  if old.status in ('DELIVERED', 'RETURNED') and not private.internal_flag('maintenance') then
    raise exception 'Encomenda finalizada não pode ser alterada' using errcode = '42501';
  end if;

  if new.status is distinct from old.status then
    if not exists (
      select 1 from public.package_status_transitions t
      where t.from_status = old.status and t.to_status = new.status
    ) then
      raise exception 'Transição de status inválida: % -> %', old.status, new.status using errcode = '23514';
    end if;

    if new.status in ('DELIVERED', 'RETURNED') then
      new.closed_at := now();
    end if;
  end if;

  return new;
end;
$$;

create trigger packages_before_update
  before update on public.packages
  for each row execute function private.packages_before_update();

-- ------------------------------------------------- histórico automático
create or replace function private.packages_log_events()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_note text := nullif(current_setting('entregai.event_note', true), '');
begin
  if tg_op = 'INSERT' then
    insert into public.package_events (condominium_id, package_id, event_type, to_status, actor_id, data)
    values (
      new.condominium_id, new.id, 'CREATED', new.status, coalesce(v_actor, new.received_by),
      jsonb_strip_nulls(jsonb_build_object(
        'carrier', new.carrier,
        'storage_location_id', new.storage_location_id,
        'has_photo', new.photo_path is not null
      ))
    );
    return new;
  end if;

  if new.anonymized_at is not null and old.anonymized_at is null then
    insert into public.package_events (condominium_id, package_id, event_type, actor_id)
    values (new.condominium_id, new.id, 'ANONYMIZED', v_actor);
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into public.package_events (condominium_id, package_id, event_type, from_status, to_status, actor_id, data)
    values (
      new.condominium_id, new.id,
      case when new.status = 'DELIVERED' then 'DELIVERED'::public.package_event_type
           else 'STATUS_CHANGED'::public.package_event_type end,
      old.status, new.status, v_actor,
      jsonb_strip_nulls(jsonb_build_object(
        'note', v_note,
        'pickup_method', new.pickup_method,
        'delivered_to_name', new.delivered_to_name
      ))
    );
  end if;

  if new.storage_location_id is distinct from old.storage_location_id then
    insert into public.package_events (condominium_id, package_id, event_type, actor_id, data)
    values (
      new.condominium_id, new.id, 'LOCATION_CHANGED', v_actor,
      jsonb_build_object('from', old.storage_location_id, 'to', new.storage_location_id)
    );
  end if;

  if new.photo_path is distinct from old.photo_path and new.photo_path is not null then
    insert into public.package_events (condominium_id, package_id, event_type, actor_id)
    values (new.condominium_id, new.id, 'PHOTO_ADDED', v_actor);
  end if;

  if (new.carrier, new.tracking_code, new.description, new.notes, new.recipient_name, new.recipient_resident_id)
     is distinct from
     (old.carrier, old.tracking_code, old.description, old.notes, old.recipient_name, old.recipient_resident_id) then
    insert into public.package_events (condominium_id, package_id, event_type, actor_id)
    values (new.condominium_id, new.id, 'DETAILS_UPDATED', v_actor);
  end if;

  return new;
end;
$$;

create trigger packages_log_insert
  after insert on public.packages
  for each row execute function private.packages_log_events();

create trigger packages_log_update
  after update on public.packages
  for each row execute function private.packages_log_events();

-- ------------------------------------------- histórico imutável (append-only)
create or replace function private.package_events_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and private.internal_flag('purge') then
    return old;
  end if;
  raise exception 'O histórico de encomendas é imutável' using errcode = '42501';
end;
$$;

create trigger package_events_immutable
  before update or delete on public.package_events
  for each row execute function private.package_events_immutable();

-- ------------------------------------------------- RPC: mudar status
-- Entrega (DELIVERED) só ocorre via public.confirm_pickup.
create or replace function public.change_package_status(
  p_package_id uuid,
  p_to_status public.package_status,
  p_storage_location_id uuid default null,
  p_note text default null
)
returns public.packages
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pkg public.packages;
begin
  if (select auth.uid()) is null then
    raise exception 'Não autenticado' using errcode = '28000';
  end if;

  select * into v_pkg from public.packages where id = p_package_id for update;
  if not found or not private.is_condo_staff(v_pkg.condominium_id) then
    raise exception 'Encomenda não encontrada' using errcode = 'P0002';
  end if;

  if p_to_status = 'DELIVERED' then
    raise exception 'Use confirm_pickup para registrar a retirada' using errcode = '22023';
  end if;

  if p_note is not null and char_length(p_note) > 500 then
    raise exception 'Observação muito longa' using errcode = '22001';
  end if;

  perform set_config('entregai.event_note', coalesce(p_note, ''), true);

  update public.packages
     set status = p_to_status,
         storage_location_id = coalesce(p_storage_location_id, storage_location_id)
   where id = p_package_id
  returning * into v_pkg;

  perform set_config('entregai.event_note', '', true);

  if p_to_status in ('RETURNED', 'INCIDENT') then
    update public.pickup_authorizations
       set status = 'REVOKED', revoked_at = now()
     where package_id = p_package_id and status = 'ACTIVE';
  end if;

  return v_pkg;
end;
$$;

revoke all on function public.change_package_status(uuid, public.package_status, uuid, text) from public, anon;
grant execute on function public.change_package_status(uuid, public.package_status, uuid, text) to authenticated;
