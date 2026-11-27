-- =============================================================================
-- entregaí · 0011 · Segurança do login
--
-- 1) Bloqueio por tentativas de senha (Auth Hook "Password Verification
--    Attempt"): 5 senhas erradas em 15 minutos bloqueiam a conta por 15
--    minutos, mesmo que a senha seguinte esteja correta.
--    ATIVAÇÃO: Dashboard → Authentication → Hooks → Password Verification
--    Attempt → Postgres → public.hook_password_verification_attempt.
--
-- 2) Convites de acesso: concedem SUPERADMIN e/ou vínculos a um e-mail
--    SOMENTE quando esse e-mail é confirmado no Supabase Auth (quem cadastra um
--    e-mail alheio não recebe nada sem acesso à caixa de entrada).
-- =============================================================================

-- ----------------------------------------------- 1. bloqueio de senha
create table private.auth_password_attempts (
  user_id uuid primary key,
  failed_count integer not null default 0,
  window_started_at timestamptz not null default now(),
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

create or replace function public.hook_password_verification_attempt(event jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  c_max_failures constant integer := 5;
  c_window constant interval := interval '15 minutes';
  c_lock constant interval := interval '15 minutes';
  v_user uuid := (event ->> 'user_id')::uuid;
  v_valid boolean := coalesce((event ->> 'valid')::boolean, false);
  v_row private.auth_password_attempts;
begin
  select * into v_row from private.auth_password_attempts where user_id = v_user for update;

  -- Conta bloqueada: rejeita qualquer tentativa até expirar.
  if found and v_row.locked_until is not null and v_row.locked_until > now() then
    return jsonb_build_object(
      'decision', 'reject',
      'message', 'Conta temporariamente bloqueada por excesso de tentativas. Tente novamente em alguns minutos.',
      'should_logout_user', false
    );
  end if;

  if v_valid then
    delete from private.auth_password_attempts where user_id = v_user;
    return jsonb_build_object('decision', 'continue');
  end if;

  insert into private.auth_password_attempts as a (user_id, failed_count, window_started_at, updated_at)
  values (v_user, 1, now(), now())
  on conflict (user_id) do update
    set failed_count = case when a.window_started_at < now() - c_window or a.locked_until is not null then 1 else a.failed_count + 1 end,
        window_started_at = case when a.window_started_at < now() - c_window or a.locked_until is not null then now() else a.window_started_at end,
        locked_until = null,
        updated_at = now()
  returning * into v_row;

  if v_row.failed_count >= c_max_failures then
    update private.auth_password_attempts set locked_until = now() + c_lock where user_id = v_user;
    return jsonb_build_object(
      'decision', 'reject',
      'message', 'Conta temporariamente bloqueada por excesso de tentativas. Tente novamente em 15 minutos.',
      'should_logout_user', false
    );
  end if;

  return jsonb_build_object('decision', 'continue');
end;
$$;

-- Somente o serviço de autenticação executa o hook.
grant usage on schema private to supabase_auth_admin;
grant select, insert, update, delete on private.auth_password_attempts to supabase_auth_admin;
revoke all on function public.hook_password_verification_attempt(jsonb) from public, anon, authenticated;
grant execute on function public.hook_password_verification_attempt(jsonb) to supabase_auth_admin;

-- ----------------------------------------------- 2. convites de acesso
create table private.access_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(btrim(email)) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  platform_admin boolean not null default false,
  condominium_id uuid references public.condominiums (id) on delete cascade,
  role public.membership_role,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  check (platform_admin or (condominium_id is not null and role is not null))
);
create index access_invites_email_idx on private.access_invites (email) where accepted_at is null;

create or replace function private.apply_access_invites()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email_confirmed_at is null or new.email is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.email_confirmed_at is not null and old.email is not distinct from new.email then
    return new;
  end if;

  -- garante o perfil (criado pelo trigger on_auth_user_created)
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(left(new.raw_user_meta_data ->> 'full_name', 120), ''))
  on conflict (id) do nothing;

  insert into public.platform_admins (user_id)
  select new.id from private.access_invites i
  where i.email = lower(new.email) and i.accepted_at is null and i.platform_admin
  on conflict do nothing;

  insert into public.memberships (condominium_id, user_id, role)
  select i.condominium_id, new.id, i.role from private.access_invites i
  where i.email = lower(new.email) and i.accepted_at is null and i.condominium_id is not null
  on conflict (condominium_id, user_id, role) do update set status = 'ACTIVE';

  update private.access_invites set accepted_at = now()
  where email = lower(new.email) and accepted_at is null;
  return new;
end;
$$;

create trigger on_auth_user_confirmed
  after insert or update of email_confirmed_at, email on auth.users
  for each row execute function private.apply_access_invites();

revoke all on function private.apply_access_invites() from public, anon, authenticated;
