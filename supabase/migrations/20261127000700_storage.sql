-- =============================================================================
-- entregaí · 0007 · Storage privado para fotos de encomendas
--
-- Convenção de caminho: {condominium_id}/{ano}/{uuid}.{ext}
-- O bucket é PRIVADO: o acesso ocorre somente via URLs assinadas temporárias
-- (supabase.storage.from('package-photos').createSignedUrl(path, 300)).
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('package-photos', 'package-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Converte texto em uuid sem lançar erro.
create or replace function private.try_uuid(p_value text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  return p_value::uuid;
exception when others then
  return null;
end;
$$;

create or replace function private.can_read_package_photo(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.packages p
    where p.photo_path = p_object_name
      and (private.is_condo_staff(p.condominium_id) or private.is_unit_resident(p.unit_id))
  );
$$;

create policy package_photos_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'package-photos'
    and private.is_condo_staff(private.try_uuid((storage.foldername(name))[1]))
  );

create policy package_photos_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'package-photos'
    and (
      private.is_condo_staff(private.try_uuid((storage.foldername(name))[1]))
      or private.can_read_package_photo(name)
    )
  );

create policy package_photos_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'package-photos'
    and private.is_condo_admin(private.try_uuid((storage.foldername(name))[1]))
  );
