# Banco de dados

Migrations em `supabase/migrations`, aplicadas em ordem:

| Arquivo | Conteúdo |
| --- | --- |
| `…0100_extensions_and_types` | pgcrypto, schema `private`, enums |
| `…0200_core_tables` | tabelas, FKs compostas, índices, constraints, `updated_at` |
| `…0300_security_helpers_and_rls` | funções de autorização, GRANTs mínimos, políticas RLS |
| `…0400_package_workflow` | transições de status, numeração, eventos automáticos, histórico imutável, `change_package_status` |
| `…0500_pickup_authorizations` | QR/PIN com hash, `create_pickup_authorization`, `lookup_pickup_token`, `confirm_pickup`, `revoke_pickup_authorization` |
| `…0600_notifications_and_audit` | fila/log de notificações, `mark_all_notifications_read`, auditoria |
| `…0700_storage` | bucket privado `package-photos` e políticas |
| `…0800_retention` | `private.apply_retention()` (LGPD) |
| `…0900_function_privileges` | endurecimento de EXECUTE |
| `…1000_service_role_rpcs` | `run_retention`, `mark_notification_result` (apenas service role) |

## Tabelas

| Tabela | Propósito |
| --- | --- |
| `condominiums` | tenant; `settings` (TTL de códigos, tentativas, retenção, e-mail) |
| `profiles` | perfil 1:1 com `auth.users` (criado por trigger) |
| `platform_admins` | SUPERADMINs |
| `memberships` | usuário × condomínio × papel |
| `buildings`, `units` | estrutura física |
| `unit_residents` | moradores (com ou sem conta); documento só com 4 últimos dígitos |
| `storage_locations` | prateleiras/armários |
| `packages` | encomendas |
| `package_events` | histórico **append-only** |
| `package_status_transitions` | transições válidas (fonte da verdade) |
| `pickup_authorizations` | códigos de retirada (apenas hashes) |
| `notification_logs` | notificações in-app e fila de canais externos |
| `audit_logs` | quem alterou o quê (somente nomes de colunas) |

## Status e transições

```
RECEIVED ─▶ STORED ─▶ DELIVERED
   │  ╲        │ ╲
   │   ╲       │  ╲─▶ RETURNED
   │    ╲─────▶ INCIDENT ─▶ STORED | DELIVERED | RETURNED
   └─▶ DELIVERED | RETURNED | INCIDENT
```

`DELIVERED` e `RETURNED` são finais. Regras adicionais:
- `STORED` exige `storage_location_id`;
- `DELIVERED` exige `delivered_at`, `delivered_by` e `pickup_method`, e só é
  atingido via `confirm_pickup`;
- campos de identificação (condomínio, unidade, número, quem recebeu) são imutáveis;
- encomendas finalizadas não podem ser editadas (exceto pela rotina de retenção).

## Tipos TypeScript

`src/types/database.ts` foi escrito no formato do `supabase gen types`. Com o
Supabase local rodando, gere `src/types/database.generated.ts` com
`npm run db:types` e compare/substitua.
