-- =============================================================================
-- entregaí · 0001 · Extensões, schemas auxiliares e tipos enumerados
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- Schema privado para funções auxiliares de segurança. NÃO é exposto pela API
-- (PostgREST expõe apenas o schema "public").
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- Papéis dentro de um condomínio. SUPERADMIN é um papel de plataforma e vive
-- em public.platform_admins (não é vínculo com condomínio).
create type public.membership_role as enum ('ADMIN', 'RECEPTIONIST', 'RESIDENT');

create type public.membership_status as enum ('ACTIVE', 'INVITED', 'DISABLED');

create type public.condominium_status as enum ('ACTIVE', 'SUSPENDED', 'ARCHIVED');

create type public.package_status as enum ('RECEIVED', 'STORED', 'DELIVERED', 'RETURNED', 'INCIDENT');

create type public.package_event_type as enum (
  'CREATED',
  'STATUS_CHANGED',
  'LOCATION_CHANGED',
  'PHOTO_ADDED',
  'DETAILS_UPDATED',
  'NOTE',
  'PICKUP_CODE_ISSUED',
  'PICKUP_CODE_REVOKED',
  'PICKUP_FAILED_ATTEMPT',
  'DELIVERED',
  'ANONYMIZED'
);

create type public.pickup_status as enum ('ACTIVE', 'USED', 'REVOKED', 'EXPIRED', 'BLOCKED');

create type public.pickup_method as enum ('QR_CODE', 'PIN', 'MANUAL');

create type public.resident_relationship as enum ('OWNER', 'TENANT', 'DEPENDENT', 'OTHER');

create type public.notification_channel as enum ('IN_APP', 'EMAIL', 'WHATSAPP', 'PUSH');

create type public.notification_type as enum (
  'PACKAGE_RECEIVED',
  'PACKAGE_DELIVERED',
  'PICKUP_CODE_ISSUED',
  'PACKAGE_REMINDER',
  'PACKAGE_INCIDENT'
);

create type public.notification_status as enum ('PENDING', 'SENT', 'FAILED', 'SKIPPED');

-- Atualiza updated_at automaticamente.
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
