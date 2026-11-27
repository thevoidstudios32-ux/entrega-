-- =============================================================================
-- entregaí · 0003 · Funções de segurança, privilégios e Row Level Security
--
-- Estratégia:
--  * As funções auxiliares ficam no schema "private" (não exposto pela API).
--  * São SECURITY DEFINER apenas para LER memberships/platform_admins sem
--    disparar RLS recursivamente. São STABLE, com search_path vazio, e
--    retornam apenas booleanos sobre o PRÓPRIO usuário (auth.uid()).
--  * Privilégios de tabela (GRANT) limitam colunas; RLS limita linhas.
-- =============================================================================

-- ---------------------------------------------------------------- helpers
create or replace function private.is_superadmin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.platform_admins pa where pa.user_id = (select auth.uid())
  );
$$;

create or replace function private.has_role(p_condominium_id uuid, p_roles public.membership_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    join public.condominiums c on c.id = m.condominium_id
    where m.condominium_id = p_condominium_id
      and m.user_id = (select auth.uid())
      and m.status = 'ACTIVE'
      and m.role = any (p_roles)
      and c.status <> 'ARCHIVED'
  );
$$;

create or replace function private.is_condo_member(p_condominium_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select private.is_superadmin()
      or private.has_role(p_condominium_id, array['ADMIN', 'RECEPTIONIST', 'RESIDENT']::public.membership_role[]);
$$;

create or replace function private.is_condo_admin(p_condominium_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select private.is_superadmin()
      or private.has_role(p_condominium_id, array['ADMIN']::public.membership_role[]);
$$;

create or replace function private.is_condo_staff(p_condominium_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select private.is_superadmin()
      or private.has_role(p_condominium_id, array['ADMIN', 'RECEPTIONIST']::public.membership_role[]);
$$;

-- O usuário atual é morador ATIVO desta unidade (e tem vínculo RESIDENT ativo)?
create or replace function private.is_unit_resident(p_unit_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.unit_residents ur
    join public.memberships m
      on m.condominium_id = ur.condominium_id
     and m.user_id = ur.user_id
     and m.role = 'RESIDENT'
     and m.status = 'ACTIVE'
    where ur.unit_id = p_unit_id
      and ur.user_id = (select auth.uid())
      and ur.active
  );
$$;

-- Equipe (ADMIN/RECEPTIONIST) pode ver perfis de pessoas vinculadas ao mesmo condomínio.
create or replace function private.can_view_profile(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_profile_id = (select auth.uid())
      or private.is_superadmin()
      or exists (
        select 1
        from public.memberships target
        join public.memberships viewer
          on viewer.condominium_id = target.condominium_id
         and viewer.user_id = (select auth.uid())
         and viewer.status = 'ACTIVE'
         and viewer.role in ('ADMIN', 'RECEPTIONIST')
        where target.user_id = p_profile_id
      )
      or exists (
        -- moradores da mesma unidade enxergam-se mutuamente
        select 1
        from public.unit_residents a
        join public.unit_residents b on b.unit_id = a.unit_id and b.active
        where a.user_id = (select auth.uid()) and a.active and b.user_id = p_profile_id
      );
$$;

revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated, service_role;

-- ------------------------------------------------ criação automática de perfil
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(left(new.raw_user_meta_data ->> 'full_name', 120), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Apenas SUPERADMIN pode alterar o status comercial de um condomínio.
create or replace function private.guard_condominium_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status
     and (select auth.uid()) is not null
     and not private.is_superadmin() then
    raise exception 'Somente a administração da plataforma pode alterar o status do condomínio'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guard_condominium_update
  before update on public.condominiums
  for each row execute function private.guard_condominium_update();

-- ---------------------------------------------------------------- privilégios
-- O Supabase concede ALL por padrão a anon/authenticated. Revogamos tudo e
-- concedemos o mínimo necessário. "anon" não acessa nenhuma tabela.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, public;

grant select, insert on public.condominiums to authenticated;
grant update (name, cnpj, address_line, city, state, postal_code, phone, email, timezone, settings, status)
  on public.condominiums to authenticated;

grant select on public.profiles to authenticated;
grant update (full_name, phone, avatar_path) on public.profiles to authenticated;

grant select on public.platform_admins to authenticated;

grant select, insert, delete on public.memberships to authenticated;
grant update (role, status) on public.memberships to authenticated;

grant select, insert, update, delete on public.buildings to authenticated;
grant select, insert, update, delete on public.units to authenticated;
grant select, insert, update, delete on public.storage_locations to authenticated;
grant select, insert, update, delete on public.unit_residents to authenticated;

grant select on public.packages to authenticated;
grant insert (
  condominium_id, building_id, unit_id, recipient_resident_id, recipient_name, carrier,
  tracking_code, description, notes, photo_path, storage_location_id, status
) on public.packages to authenticated;
-- status/entrega NÃO são atualizáveis diretamente: apenas via RPCs validadas.
grant update (
  recipient_resident_id, recipient_name, carrier, tracking_code, description, notes,
  photo_path, storage_location_id
) on public.packages to authenticated;

grant select, insert on public.package_events to authenticated;

-- Hashes de token/PIN nunca são legíveis pela API.
grant select (
  id, condominium_id, package_id, unit_id, issued_by, authorized_name, authorized_document_last4,
  status, expires_at, failed_attempts, max_attempts, used_at, used_by, used_method, revoked_at,
  created_at, updated_at
) on public.pickup_authorizations to authenticated;

grant select on public.notification_logs to authenticated;
grant update (read_at) on public.notification_logs to authenticated;

grant select on public.audit_logs to authenticated;

-- -------------------------------------------------------------------- RLS
alter table public.condominiums enable row level security;
alter table public.profiles enable row level security;
alter table public.platform_admins enable row level security;
alter table public.memberships enable row level security;
alter table public.buildings enable row level security;
alter table public.units enable row level security;
alter table public.unit_residents enable row level security;
alter table public.storage_locations enable row level security;
alter table public.packages enable row level security;
alter table public.package_events enable row level security;
alter table public.pickup_authorizations enable row level security;
alter table public.notification_logs enable row level security;
alter table public.audit_logs enable row level security;

-- condominiums
create policy condominiums_select on public.condominiums
  for select to authenticated using (private.is_condo_member(id));
create policy condominiums_insert on public.condominiums
  for insert to authenticated with check (private.is_superadmin());
create policy condominiums_update on public.condominiums
  for update to authenticated using (private.is_condo_admin(id)) with check (private.is_condo_admin(id));

-- profiles
create policy profiles_select on public.profiles
  for select to authenticated using (private.can_view_profile(id));
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- platform_admins: o próprio usuário descobre se é superadmin.
create policy platform_admins_select on public.platform_admins
  for select to authenticated using (user_id = (select auth.uid()) or private.is_superadmin());

-- memberships
create policy memberships_select on public.memberships
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_condo_admin(condominium_id));
create policy memberships_insert on public.memberships
  for insert to authenticated with check (private.is_condo_admin(condominium_id));
create policy memberships_update on public.memberships
  for update to authenticated
  using (private.is_condo_admin(condominium_id)) with check (private.is_condo_admin(condominium_id));
create policy memberships_delete on public.memberships
  for delete to authenticated using (private.is_condo_admin(condominium_id));

-- buildings / units / storage_locations: leitura por membros; escrita por ADMIN.
create policy buildings_select on public.buildings
  for select to authenticated using (private.is_condo_member(condominium_id));
create policy buildings_write on public.buildings
  for all to authenticated
  using (private.is_condo_admin(condominium_id)) with check (private.is_condo_admin(condominium_id));

create policy units_select on public.units
  for select to authenticated
  using (private.is_condo_staff(condominium_id) or private.is_unit_resident(id));
create policy units_write on public.units
  for all to authenticated
  using (private.is_condo_admin(condominium_id)) with check (private.is_condo_admin(condominium_id));

create policy storage_locations_select on public.storage_locations
  for select to authenticated using (private.is_condo_staff(condominium_id));
create policy storage_locations_write on public.storage_locations
  for all to authenticated
  using (private.is_condo_admin(condominium_id)) with check (private.is_condo_admin(condominium_id));

-- unit_residents: equipe vê todos do condomínio; morador vê os da própria unidade.
create policy unit_residents_select on public.unit_residents
  for select to authenticated
  using (private.is_condo_staff(condominium_id) or private.is_unit_resident(unit_id));
create policy unit_residents_write on public.unit_residents
  for all to authenticated
  using (private.is_condo_admin(condominium_id)) with check (private.is_condo_admin(condominium_id));

-- packages
create policy packages_select on public.packages
  for select to authenticated
  using (private.is_condo_staff(condominium_id) or private.is_unit_resident(unit_id));
create policy packages_insert on public.packages
  for insert to authenticated with check (private.is_condo_staff(condominium_id));
create policy packages_update on public.packages
  for update to authenticated
  using (private.is_condo_staff(condominium_id)) with check (private.is_condo_staff(condominium_id));

-- package_events: leitura segue a encomenda; equipe pode inserir apenas NOTE.
create policy package_events_select on public.package_events
  for select to authenticated
  using (
    private.is_condo_staff(condominium_id)
    or exists (
      select 1 from public.packages p
      where p.id = package_events.package_id and private.is_unit_resident(p.unit_id)
    )
  );
create policy package_events_insert_note on public.package_events
  for insert to authenticated
  with check (
    event_type = 'NOTE'
    and actor_id = (select auth.uid())
    and private.is_condo_staff(condominium_id)
  );

-- pickup_authorizations: leitura pela equipe ou moradores da unidade. Escrita só via RPC.
create policy pickup_select on public.pickup_authorizations
  for select to authenticated
  using (private.is_condo_staff(condominium_id) or private.is_unit_resident(unit_id));

-- notification_logs: destinatário vê as suas; ADMIN vê o histórico do condomínio.
create policy notifications_select on public.notification_logs
  for select to authenticated
  using (recipient_user_id = (select auth.uid()) or private.is_condo_admin(condominium_id));
create policy notifications_mark_read on public.notification_logs
  for update to authenticated
  using (recipient_user_id = (select auth.uid()) and channel = 'IN_APP')
  with check (recipient_user_id = (select auth.uid()) and channel = 'IN_APP');

-- audit_logs: somente ADMIN do condomínio ou SUPERADMIN.
create policy audit_logs_select on public.audit_logs
  for select to authenticated
  using (
    private.is_superadmin()
    or (condominium_id is not null and private.is_condo_admin(condominium_id))
  );
