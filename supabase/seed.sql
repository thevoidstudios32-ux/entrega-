-- =============================================================================
-- entregaí · SEED DE DEMONSTRAÇÃO — SOMENTE AMBIENTE LOCAL
--
-- ⚠️ Todos os dados abaixo são FICTÍCIOS e servem apenas para desenvolvimento.
-- NUNCA execute este arquivo em produção.
--
-- Contas criadas (senha de todas: EntregaiDemo2026):
--   plataforma@demo.example.com  → SUPERADMIN
--   sindica@demo.example.com     → ADMIN do "Residencial Demonstração"
--   portaria@demo.example.com    → RECEPTIONIST
--   morador@demo.example.com     → RESIDENT (Bloco A · 101)
-- =============================================================================

do $$
declare
  v_users constant jsonb := jsonb_build_array(
    jsonb_build_object('id', 'd0000000-0000-4000-8000-000000000001', 'email', 'plataforma@demo.example.com', 'name', 'Plataforma Demonstração'),
    jsonb_build_object('id', 'd0000000-0000-4000-8000-000000000002', 'email', 'sindica@demo.example.com', 'name', 'Síndica Demonstração'),
    jsonb_build_object('id', 'd0000000-0000-4000-8000-000000000003', 'email', 'portaria@demo.example.com', 'name', 'Portaria Demonstração'),
    jsonb_build_object('id', 'd0000000-0000-4000-8000-000000000004', 'email', 'morador@demo.example.com', 'name', 'Morador Demonstração')
  );
  u jsonb;
begin
  for u in select * from jsonb_array_elements(v_users) loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000', (u ->> 'id')::uuid, 'authenticated', 'authenticated', u ->> 'email',
      extensions.crypt('EntregaiDemo2026', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('full_name', u ->> 'name'), now(), now(),
      '', '', '', ''
    ) on conflict (id) do nothing;

    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), (u ->> 'id')::uuid, u ->> 'id',
      jsonb_build_object('sub', u ->> 'id', 'email', u ->> 'email', 'email_verified', true),
      'email', now(), now(), now()
    ) on conflict (provider_id, provider) do nothing;
  end loop;
end;
$$;

insert into public.platform_admins (user_id) values ('d0000000-0000-4000-8000-000000000001') on conflict do nothing;

insert into public.condominiums (id, name, slug, city, state)
values ('d1000000-0000-4000-8000-000000000001', 'Residencial Demonstração', 'residencial-demonstracao', 'Cidade Exemplo', 'SP')
on conflict (id) do nothing;

insert into public.memberships (condominium_id, user_id, role) values
  ('d1000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002', 'ADMIN'),
  ('d1000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000003', 'RECEPTIONIST'),
  ('d1000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000004', 'RESIDENT')
on conflict do nothing;

insert into public.buildings (id, condominium_id, name, code, sort_order) values
  ('d2000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 'Bloco A', 'A', 0),
  ('d2000000-0000-4000-8000-000000000002', 'd1000000-0000-4000-8000-000000000001', 'Bloco B', 'B', 1)
on conflict do nothing;

insert into public.units (condominium_id, building_id, identifier, floor)
select 'd1000000-0000-4000-8000-000000000001', b.id, f || lpad(n::text, 2, '0'), f
from public.buildings b, generate_series(1, 4) f, generate_series(1, 2) n
where b.condominium_id = 'd1000000-0000-4000-8000-000000000001'
on conflict do nothing;

insert into public.unit_residents (condominium_id, unit_id, user_id, full_name, relationship, is_primary)
select 'd1000000-0000-4000-8000-000000000001', u.id, 'd0000000-0000-4000-8000-000000000004', 'Morador Demonstração', 'OWNER', true
from public.units u
where u.building_id = 'd2000000-0000-4000-8000-000000000001' and u.identifier = '101'
on conflict do nothing;

-- Morador SEM conta (ex.: sem smartphone) — retirada por PIN impresso ou conferência manual.
insert into public.unit_residents (condominium_id, unit_id, full_name, relationship, is_primary)
select 'd1000000-0000-4000-8000-000000000001', u.id, 'Moradora Sem Smartphone (exemplo)', 'OWNER', true
from public.units u
where u.building_id = 'd2000000-0000-4000-8000-000000000002' and u.identifier = '201'
  and not exists (select 1 from public.unit_residents r where r.unit_id = u.id);

insert into public.storage_locations (condominium_id, code, name, description) values
  ('d1000000-0000-4000-8000-000000000001', 'P1', 'Prateleira 1', 'Pacotes pequenos'),
  ('d1000000-0000-4000-8000-000000000001', 'P2', 'Prateleira 2', 'Pacotes médios'),
  ('d1000000-0000-4000-8000-000000000001', 'ARM', 'Armário refrigerado', 'Perecíveis')
on conflict do nothing;
