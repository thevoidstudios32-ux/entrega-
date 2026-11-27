-- =============================================================================
-- entregaí · 0005 · Retirada segura: QR Code, PIN e verificação manual
--
--  * Token do QR Code: 32 bytes aleatórios (pgcrypto) → 64 caracteres hex.
--  * PIN: 6 dígitos aleatórios, com salt por autorização.
--  * Apenas SHA-256 dos segredos é armazenado; o valor em claro é devolvido
--    uma única vez na emissão.
--  * Validação sempre no servidor, com expiração, uso único, limite de
--    tentativas por código e limite de falhas por funcionário.
-- =============================================================================

create or replace function private.pin_digest(p_salt bytea, p_pin text)
returns bytea
language sql
immutable
set search_path = ''
as $$
  select sha256(p_salt || convert_to(p_pin, 'UTF8'));
$$;

create or replace function private.random_pin()
returns text
language sql
volatile
set search_path = ''
as $$
  -- 32 bits aleatórios reduzidos a 6 dígitos (viés < 0,03%).
  select lpad(
    ((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint) % 1000000)::text,
    6, '0'
  );
$$;

-- Número de falhas recentes do funcionário (proteção contra tentativas repetidas).
create or replace function private.recent_pickup_failures(p_actor uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select (
    (select count(*) from public.package_events e
      where e.actor_id = p_actor
        and e.event_type = 'PICKUP_FAILED_ATTEMPT'
        and e.created_at > now() - interval '15 minutes')
    +
    (select count(*) from public.audit_logs a
      where a.actor_id = p_actor
        and a.action = 'PICKUP_TOKEN_NOT_FOUND'
        and a.created_at > now() - interval '15 minutes')
  )::integer;
$$;

-- ------------------------------------------------------------- emissão
create or replace function public.create_pickup_authorization(
  p_package_id uuid,
  p_authorized_name text default null,
  p_authorized_document_last4 text default null,
  p_ttl_minutes integer default null
)
returns table (authorization_id uuid, token text, pin text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_pkg public.packages;
  v_settings jsonb;
  v_ttl integer;
  v_token_bytes bytea := extensions.gen_random_bytes(32);
  v_salt bytea := extensions.gen_random_bytes(16);
  v_pin text := private.random_pin();
  v_id uuid;
  v_expires timestamptz;
begin
  if v_uid is null then
    raise exception 'Não autenticado' using errcode = '28000';
  end if;

  select * into v_pkg from public.packages p where p.id = p_package_id for update;
  if not found
     or not (private.is_unit_resident(v_pkg.unit_id) or private.is_condo_staff(v_pkg.condominium_id)) then
    raise exception 'Encomenda não encontrada' using errcode = 'P0002';
  end if;

  if v_pkg.status not in ('RECEIVED', 'STORED') then
    raise exception 'Esta encomenda não está disponível para retirada' using errcode = '22023';
  end if;

  if p_authorized_name is not null and char_length(btrim(p_authorized_name)) not between 2 and 120 then
    raise exception 'Nome do autorizado inválido' using errcode = '22023';
  end if;

  select c.settings into v_settings from public.condominiums c where c.id = v_pkg.condominium_id;
  v_ttl := coalesce(p_ttl_minutes, (v_settings ->> 'pickup_code_ttl_minutes')::integer, 4320);
  v_ttl := least(greatest(v_ttl, 5), 20160); -- entre 5 minutos e 14 dias
  v_expires := now() + make_interval(mins => v_ttl);

  -- Revoga código anterior ativo (apenas um ativo por encomenda).
  with revoked as (
    update public.pickup_authorizations pa
       set status = 'REVOKED', revoked_at = now()
     where pa.package_id = v_pkg.id and pa.status = 'ACTIVE'
    returning pa.id
  )
  insert into public.package_events (condominium_id, package_id, event_type, actor_id, data)
  select v_pkg.condominium_id, v_pkg.id, 'PICKUP_CODE_REVOKED', v_uid, jsonb_build_object('authorization_id', r.id, 'reason', 'REISSUED')
  from revoked r;

  insert into public.pickup_authorizations (
    condominium_id, package_id, unit_id, issued_by, authorized_name, authorized_document_last4,
    token_hash, pin_salt, pin_hash, expires_at, max_attempts
  ) values (
    v_pkg.condominium_id, v_pkg.id, v_pkg.unit_id, v_uid, nullif(btrim(p_authorized_name), ''),
    p_authorized_document_last4, sha256(v_token_bytes), v_salt, private.pin_digest(v_salt, v_pin),
    v_expires, least(greatest(coalesce((v_settings ->> 'pickup_max_attempts')::integer, 5), 1), 20)
  )
  returning id into v_id;

  insert into public.package_events (condominium_id, package_id, event_type, actor_id, data)
  values (v_pkg.condominium_id, v_pkg.id, 'PICKUP_CODE_ISSUED', v_uid,
          jsonb_build_object('authorization_id', v_id, 'expires_at', v_expires,
                             'third_party', p_authorized_name is not null));

  return query select v_id, encode(v_token_bytes, 'hex'), v_pin, v_expires;
end;
$$;

-- ------------------------------------------------------------- revogação
create or replace function public.revoke_pickup_authorization(p_authorization_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_auth public.pickup_authorizations;
begin
  select * into v_auth from public.pickup_authorizations where id = p_authorization_id for update;
  if not found
     or not (private.is_unit_resident(v_auth.unit_id) or private.is_condo_staff(v_auth.condominium_id)) then
    raise exception 'Autorização não encontrada' using errcode = 'P0002';
  end if;
  if v_auth.status <> 'ACTIVE' then
    return;
  end if;
  update public.pickup_authorizations set status = 'REVOKED', revoked_at = now() where id = v_auth.id;
  insert into public.package_events (condominium_id, package_id, event_type, actor_id, data)
  values (v_auth.condominium_id, v_auth.package_id, 'PICKUP_CODE_REVOKED', v_uid,
          jsonb_build_object('authorization_id', v_auth.id, 'reason', 'MANUAL'));
end;
$$;

-- ----------------------------------- consulta do QR (sem consumir o código)
create or replace function public.lookup_pickup_token(p_condominium_id uuid, p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_auth public.pickup_authorizations;
  v_pkg public.packages;
begin
  if v_uid is null or not private.is_condo_staff(p_condominium_id) then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;
  if private.recent_pickup_failures(v_uid) >= 10 then
    return jsonb_build_object('ok', false, 'reason', 'RATE_LIMITED');
  end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false, 'reason', 'INVALID_FORMAT');
  end if;

  select * into v_auth from public.pickup_authorizations
   where token_hash = sha256(decode(p_token, 'hex')) and condominium_id = p_condominium_id;
  if not found then
    insert into public.audit_logs (condominium_id, actor_id, action, entity)
    values (p_condominium_id, v_uid, 'PICKUP_TOKEN_NOT_FOUND', 'pickup_authorizations');
    return jsonb_build_object('ok', false, 'reason', 'NOT_FOUND');
  end if;

  select * into v_pkg from public.packages where id = v_auth.package_id;

  return jsonb_build_object(
    'ok', v_auth.status = 'ACTIVE' and v_auth.expires_at > now(),
    'reason', case
      when v_auth.status <> 'ACTIVE' then v_auth.status::text
      when v_auth.expires_at <= now() then 'EXPIRED'
      else null end,
    'authorization_id', v_auth.id,
    'authorized_name', v_auth.authorized_name,
    'expires_at', v_auth.expires_at,
    'package', jsonb_build_object(
      'id', v_pkg.id, 'package_number', v_pkg.package_number, 'status', v_pkg.status,
      'recipient_name', v_pkg.recipient_name, 'carrier', v_pkg.carrier, 'unit_id', v_pkg.unit_id
    )
  );
end;
$$;

-- -------------------------------------------------- confirmação da retirada
-- Retorna jsonb {ok, reason, ...}. Falhas NÃO lançam exceção para que o
-- contador de tentativas e o registro de auditoria sejam persistidos.
create or replace function public.confirm_pickup(
  p_condominium_id uuid,
  p_method public.pickup_method,
  p_token text default null,
  p_package_id uuid default null,
  p_pin text default null,
  p_delivered_to_name text default null,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_auth public.pickup_authorizations;
  v_pkg public.packages;
  v_name text;
begin
  if v_uid is null or not private.is_condo_staff(p_condominium_id) then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;

  if private.recent_pickup_failures(v_uid) >= 10 then
    return jsonb_build_object('ok', false, 'reason', 'RATE_LIMITED');
  end if;

  if p_note is not null and char_length(p_note) > 500 then
    return jsonb_build_object('ok', false, 'reason', 'NOTE_TOO_LONG');
  end if;

  -- 1) Localiza a autorização / encomenda conforme o método.
  if p_method = 'QR_CODE' then
    if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
      return jsonb_build_object('ok', false, 'reason', 'INVALID_FORMAT');
    end if;
    select * into v_auth from public.pickup_authorizations
     where token_hash = sha256(decode(p_token, 'hex')) and condominium_id = p_condominium_id
     for update;
    if not found then
      insert into public.audit_logs (condominium_id, actor_id, action, entity)
      values (p_condominium_id, v_uid, 'PICKUP_TOKEN_NOT_FOUND', 'pickup_authorizations');
      return jsonb_build_object('ok', false, 'reason', 'NOT_FOUND');
    end if;

  elsif p_method = 'PIN' then
    if p_package_id is null or p_pin is null or p_pin !~ '^[0-9]{6}$' then
      return jsonb_build_object('ok', false, 'reason', 'INVALID_FORMAT');
    end if;
    select * into v_auth from public.pickup_authorizations
     where package_id = p_package_id and condominium_id = p_condominium_id
     order by created_at desc
     limit 1
     for update;
    if not found then
      return jsonb_build_object('ok', false, 'reason', 'NO_ACTIVE_CODE');
    end if;

  elsif p_method = 'MANUAL' then
    -- Fluxo para quem não tem smartphone: conferência presencial de identidade.
    if p_package_id is null
       or p_delivered_to_name is null or char_length(btrim(p_delivered_to_name)) < 2
       or p_note is null or char_length(btrim(p_note)) < 5 then
      return jsonb_build_object('ok', false, 'reason', 'MANUAL_REQUIRES_NAME_AND_NOTE');
    end if;
  else
    return jsonb_build_object('ok', false, 'reason', 'INVALID_METHOD');
  end if;

  -- 2) Valida a autorização (QR/PIN).
  if p_method in ('QR_CODE', 'PIN') then
    if v_auth.status <> 'ACTIVE' then
      return jsonb_build_object('ok', false, 'reason',
        case v_auth.status when 'USED' then 'ALREADY_USED' else v_auth.status::text end);
    end if;
    if v_auth.expires_at <= now() then
      update public.pickup_authorizations set status = 'EXPIRED' where id = v_auth.id;
      return jsonb_build_object('ok', false, 'reason', 'EXPIRED');
    end if;
    if p_method = 'PIN' and private.pin_digest(v_auth.pin_salt, p_pin) <> v_auth.pin_hash then
      update public.pickup_authorizations
         set failed_attempts = failed_attempts + 1,
             status = case when failed_attempts + 1 >= max_attempts then 'BLOCKED'::public.pickup_status else status end
       where id = v_auth.id
      returning * into v_auth;
      insert into public.package_events (condominium_id, package_id, event_type, actor_id, data)
      values (v_auth.condominium_id, v_auth.package_id, 'PICKUP_FAILED_ATTEMPT', v_uid,
              jsonb_build_object('authorization_id', v_auth.id, 'attempt', v_auth.failed_attempts));
      return jsonb_build_object(
        'ok', false,
        'reason', case when v_auth.status = 'BLOCKED' then 'BLOCKED' else 'INVALID_PIN' end,
        'remaining_attempts', greatest(v_auth.max_attempts - v_auth.failed_attempts, 0)
      );
    end if;
  end if;

  -- 3) Valida a encomenda.
  select * into v_pkg from public.packages
   where id = coalesce(v_auth.package_id, p_package_id) and condominium_id = p_condominium_id
   for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'PACKAGE_NOT_FOUND');
  end if;
  if v_pkg.status not in ('RECEIVED', 'STORED', 'INCIDENT') then
    return jsonb_build_object('ok', false, 'reason', 'PACKAGE_NOT_AVAILABLE', 'status', v_pkg.status);
  end if;

  v_name := left(btrim(coalesce(nullif(btrim(p_delivered_to_name), ''), v_auth.authorized_name, v_pkg.recipient_name)), 120);

  -- 4) Consome a autorização (uso único) e registra a retirada.
  if v_auth.id is not null then
    update public.pickup_authorizations
       set status = 'USED', used_at = now(), used_by = v_uid, used_method = p_method
     where id = v_auth.id;
  else
    update public.pickup_authorizations
       set status = 'REVOKED', revoked_at = now()
     where package_id = v_pkg.id and status = 'ACTIVE';
  end if;

  perform set_config('entregai.event_note', coalesce(p_note, ''), true);
  update public.packages
     set status = 'DELIVERED',
         delivered_at = now(),
         delivered_by = v_uid,
         delivered_to_name = v_name,
         pickup_method = p_method
   where id = v_pkg.id
  returning * into v_pkg;
  perform set_config('entregai.event_note', '', true);

  return jsonb_build_object(
    'ok', true,
    'package_id', v_pkg.id,
    'package_number', v_pkg.package_number,
    'delivered_to_name', v_pkg.delivered_to_name,
    'delivered_at', v_pkg.delivered_at
  );
end;
$$;

revoke all on function public.create_pickup_authorization(uuid, text, text, integer) from public, anon;
revoke all on function public.revoke_pickup_authorization(uuid) from public, anon;
revoke all on function public.lookup_pickup_token(uuid, text) from public, anon;
revoke all on function public.confirm_pickup(uuid, public.pickup_method, text, uuid, text, text, text) from public, anon;
grant execute on function public.create_pickup_authorization(uuid, text, text, integer) to authenticated;
grant execute on function public.revoke_pickup_authorization(uuid) to authenticated;
grant execute on function public.lookup_pickup_token(uuid, text) to authenticated;
grant execute on function public.confirm_pickup(uuid, public.pickup_method, text, uuid, text, text, text) to authenticated;
