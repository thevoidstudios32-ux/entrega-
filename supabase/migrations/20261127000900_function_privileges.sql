-- =============================================================================
-- entregaí · 0009 · Endurecimento de privilégios de funções
-- Funções criadas após a 0003 recebem EXECUTE para PUBLIC por padrão.
-- Aqui garantimos: anon não executa nada; authenticated executa apenas o
-- necessário; apply_retention fica restrita ao service_role.
-- =============================================================================

revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated, service_role;
revoke execute on function private.apply_retention() from authenticated;

revoke all on function public.change_package_status(uuid, public.package_status, uuid, text) from public, anon;
revoke all on function public.create_pickup_authorization(uuid, text, text, integer) from public, anon;
revoke all on function public.revoke_pickup_authorization(uuid) from public, anon;
revoke all on function public.lookup_pickup_token(uuid, text) from public, anon;
revoke all on function public.confirm_pickup(uuid, public.pickup_method, text, uuid, text, text, text) from public, anon;
revoke all on function public.mark_all_notifications_read() from public, anon;
