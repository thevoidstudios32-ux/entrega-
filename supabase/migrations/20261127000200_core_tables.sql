-- =============================================================================
-- entregaí · 0002 · Tabelas principais (multi-tenant)
--
-- Regra de integridade: toda entidade operacional tem condominium_id e as
-- chaves estrangeiras são COMPOSTAS (id, condominium_id). Assim é impossível,
-- no nível do banco, vincular uma unidade de um condomínio a uma encomenda de
-- outro — mesmo que uma política RLS falhe.
-- =============================================================================

-- ----------------------------------------------------------------- condomínios
create table public.condominiums (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  cnpj text check (cnpj ~ '^[0-9]{14}$'),
  address_line text check (char_length(address_line) <= 200),
  city text check (char_length(city) <= 80),
  state char(2) check (state ~ '^[A-Z]{2}$'),
  postal_code text check (postal_code ~ '^[0-9]{8}$'),
  phone text check (char_length(phone) <= 20),
  email text check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  timezone text not null default 'America/Sao_Paulo',
  status public.condominium_status not null default 'ACTIVE',
  -- Configurações operacionais (TTL de códigos, retenção, notificações).
  settings jsonb not null default jsonb_build_object(
    'pickup_code_ttl_minutes', 4320,
    'pickup_max_attempts', 5,
    'retention_days_delivered', 365,
    'retention_days_notifications', 180,
    'email_notifications_enabled', false
  ) check (jsonb_typeof(settings) = 'object'),
  package_seq bigint not null default 0,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -------------------------------------------------------------------- perfis
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  email text check (char_length(email) <= 254),
  phone text check (char_length(phone) <= 20),
  avatar_path text check (char_length(avatar_path) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Administradores da plataforma (SUPERADMIN). Gerenciado apenas via service role.
create table public.platform_admins (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------------- vínculos
create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  condominium_id uuid not null references public.condominiums (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.membership_role not null,
  status public.membership_status not null default 'ACTIVE',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (condominium_id, user_id, role)
);
create index memberships_user_idx on public.memberships (user_id) where status = 'ACTIVE';
create index memberships_condo_role_idx on public.memberships (condominium_id, role);

-- --------------------------------------------------------------------- blocos
create table public.buildings (
  id uuid primary key default gen_random_uuid(),
  condominium_id uuid not null references public.condominiums (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  code text check (char_length(code) <= 10),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (condominium_id, name),
  unique (id, condominium_id)
);

-- ------------------------------------------------------------------- unidades
create table public.units (
  id uuid primary key default gen_random_uuid(),
  condominium_id uuid not null,
  building_id uuid not null,
  identifier text not null check (char_length(btrim(identifier)) between 1 and 20),
  floor integer check (floor between -10 and 300),
  notes text check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (building_id, condominium_id)
    references public.buildings (id, condominium_id) on delete cascade,
  unique (building_id, identifier),
  unique (id, condominium_id),
  unique (id, building_id, condominium_id)
);
create index units_condo_idx on public.units (condominium_id, building_id);

-- --------------------------------------------------- moradores das unidades
-- Um morador pode NÃO ter conta (ex.: sem smartphone): user_id é opcional.
create table public.unit_residents (
  id uuid primary key default gen_random_uuid(),
  condominium_id uuid not null,
  unit_id uuid not null,
  user_id uuid references public.profiles (id) on delete set null,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
  -- LGPD / minimização: apenas os 4 últimos dígitos do documento.
  document_last4 text check (document_last4 ~ '^[0-9A-Za-z]{4}$'),
  phone text check (char_length(phone) <= 20),
  email text check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  relationship public.resident_relationship not null default 'OWNER',
  is_primary boolean not null default false,
  notifications_enabled boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (unit_id, condominium_id)
    references public.units (id, condominium_id) on delete cascade,
  unique (id, unit_id),
  unique (id, condominium_id)
);
create unique index unit_residents_unit_user_uq on public.unit_residents (unit_id, user_id) where user_id is not null;
create index unit_residents_user_idx on public.unit_residents (user_id) where active;
create index unit_residents_condo_name_idx on public.unit_residents (condominium_id, lower(full_name));

-- -------------------------------------------------- locais de armazenamento
create table public.storage_locations (
  id uuid primary key default gen_random_uuid(),
  condominium_id uuid not null references public.condominiums (id) on delete cascade,
  code text not null check (char_length(btrim(code)) between 1 and 20),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  description text check (char_length(description) <= 300),
  capacity integer check (capacity > 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (condominium_id, code),
  unique (id, condominium_id)
);

-- ----------------------------------------------------------------- encomendas
create table public.packages (
  id uuid primary key default gen_random_uuid(),
  condominium_id uuid not null references public.condominiums (id) on delete restrict,
  -- Número sequencial por condomínio (ex.: #0042), atribuído por trigger.
  package_number bigint not null default 0,
  building_id uuid not null,
  unit_id uuid not null,
  recipient_resident_id uuid,
  recipient_name text not null check (char_length(btrim(recipient_name)) between 2 and 120),
  carrier text not null check (char_length(btrim(carrier)) between 2 and 60),
  tracking_code text check (char_length(tracking_code) <= 80),
  description text check (char_length(description) <= 300),
  notes text check (char_length(notes) <= 1000),
  photo_path text check (char_length(photo_path) <= 300),
  storage_location_id uuid,
  status public.package_status not null default 'RECEIVED',
  received_at timestamptz not null default now(),
  received_by uuid not null references public.profiles (id) on delete restrict,
  delivered_at timestamptz,
  delivered_by uuid references public.profiles (id) on delete restrict,
  delivered_to_name text check (char_length(delivered_to_name) <= 120),
  pickup_method public.pickup_method,
  closed_at timestamptz,
  anonymized_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (building_id, condominium_id)
    references public.buildings (id, condominium_id) on delete restrict,
  -- A unidade precisa pertencer ao bloco E ao condomínio informados.
  foreign key (unit_id, building_id, condominium_id)
    references public.units (id, building_id, condominium_id) on delete restrict,
  -- O destinatário precisa ser morador da unidade informada.
  foreign key (recipient_resident_id, unit_id)
    references public.unit_residents (id, unit_id) on delete set null (recipient_resident_id),
  -- O local precisa pertencer ao mesmo condomínio.
  foreign key (storage_location_id, condominium_id)
    references public.storage_locations (id, condominium_id) on delete set null (storage_location_id),
  unique (id, condominium_id),
  constraint packages_delivered_fields check (
    status <> 'DELIVERED'
    or (delivered_at is not null and delivered_by is not null and pickup_method is not null)
  ),
  constraint packages_stored_requires_location check (
    status <> 'STORED' or storage_location_id is not null
  )
);
create unique index packages_condo_number_uq on public.packages (condominium_id, package_number);
create index packages_condo_status_idx on public.packages (condominium_id, status, received_at desc);
create index packages_unit_status_idx on public.packages (unit_id, status);
create index packages_tracking_idx on public.packages (condominium_id, tracking_code) where tracking_code is not null;
create index packages_location_idx on public.packages (storage_location_id) where storage_location_id is not null;

-- ------------------------------------------------- eventos de encomenda
-- Histórico imutável (append-only). Nunca é atualizado.
create table public.package_events (
  id uuid primary key default gen_random_uuid(),
  condominium_id uuid not null,
  package_id uuid not null,
  event_type public.package_event_type not null,
  from_status public.package_status,
  to_status public.package_status,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  actor_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (package_id, condominium_id)
    references public.packages (id, condominium_id) on delete cascade
);
create index package_events_package_idx on public.package_events (package_id, created_at);
create index package_events_condo_idx on public.package_events (condominium_id, created_at desc);
create index package_events_actor_failed_idx on public.package_events (actor_id, created_at)
  where event_type = 'PICKUP_FAILED_ATTEMPT';

-- ------------------------------------------------ autorizações de retirada
-- Armazena apenas HASHES do token (QR Code) e do PIN. Os valores em claro são
-- devolvidos uma única vez, no momento da emissão.
create table public.pickup_authorizations (
  id uuid primary key default gen_random_uuid(),
  condominium_id uuid not null,
  package_id uuid not null,
  unit_id uuid not null,
  issued_by uuid not null references public.profiles (id) on delete restrict,
  authorized_name text check (char_length(btrim(authorized_name)) between 2 and 120),
  authorized_document_last4 text check (authorized_document_last4 ~ '^[0-9A-Za-z]{4}$'),
  token_hash bytea not null unique check (octet_length(token_hash) = 32),
  pin_salt bytea not null check (octet_length(pin_salt) = 16),
  pin_hash bytea not null check (octet_length(pin_hash) = 32),
  status public.pickup_status not null default 'ACTIVE',
  expires_at timestamptz not null,
  failed_attempts integer not null default 0 check (failed_attempts >= 0),
  max_attempts integer not null default 5 check (max_attempts between 1 and 20),
  used_at timestamptz,
  used_by uuid references public.profiles (id) on delete restrict,
  used_method public.pickup_method,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (package_id, condominium_id)
    references public.packages (id, condominium_id) on delete cascade,
  foreign key (unit_id, condominium_id)
    references public.units (id, condominium_id) on delete cascade,
  constraint pickup_used_fields check (status <> 'USED' or (used_at is not null and used_by is not null)),
  constraint pickup_expiry_after_creation check (expires_at > created_at)
);
-- No máximo uma autorização ativa por encomenda.
create unique index pickup_one_active_per_package on public.pickup_authorizations (package_id) where status = 'ACTIVE';
create index pickup_condo_idx on public.pickup_authorizations (condominium_id, status);

-- --------------------------------------------------- notificações (log)
create table public.notification_logs (
  id uuid primary key default gen_random_uuid(),
  condominium_id uuid not null references public.condominiums (id) on delete cascade,
  package_id uuid,
  recipient_user_id uuid references public.profiles (id) on delete cascade,
  recipient_resident_id uuid,
  channel public.notification_channel not null,
  type public.notification_type not null,
  title text not null check (char_length(title) <= 160),
  body text not null check (char_length(body) <= 2000),
  status public.notification_status not null default 'PENDING',
  provider text check (char_length(provider) <= 40),
  provider_message_id text check (char_length(provider_message_id) <= 200),
  error text check (char_length(error) <= 1000),
  attempts integer not null default 0,
  read_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (package_id, condominium_id)
    references public.packages (id, condominium_id) on delete cascade,
  foreign key (recipient_resident_id, condominium_id)
    references public.unit_residents (id, condominium_id) on delete set null (recipient_resident_id),
  constraint notification_has_recipient check (recipient_user_id is not null or recipient_resident_id is not null)
);
create index notification_user_idx on public.notification_logs (recipient_user_id, created_at desc) where channel = 'IN_APP';
create index notification_pending_idx on public.notification_logs (channel, status) where status = 'PENDING';
create index notification_condo_idx on public.notification_logs (condominium_id, created_at desc);

-- -------------------------------------------------------- auditoria
create table public.audit_logs (
  id bigint generated always as identity primary key,
  -- Sem FK de propósito: o registro de auditoria sobrevive à exclusão do condomínio.
  condominium_id uuid,
  actor_id uuid,
  action text not null check (char_length(action) <= 60),
  entity text not null check (char_length(entity) <= 60),
  entity_id uuid,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_condo_idx on public.audit_logs (condominium_id, created_at desc);

-- --------------------------------------------------------- updated_at
do $$
declare
  t text;
begin
  foreach t in array array[
    'condominiums', 'profiles', 'memberships', 'buildings', 'units',
    'unit_residents', 'storage_locations', 'packages', 'pickup_authorizations'
  ] loop
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()',
      t
    );
  end loop;
end;
$$;
