/**
 * Tipos do banco de dados do entregaí.
 *
 * Escritos manualmente a partir de supabase/migrations, no MESMO formato
 * produzido por `supabase gen types typescript`. Quando houver um projeto
 * Supabase ativo, rode `npm run db:types` e substitua por
 * database.generated.ts (veja docs/decisoes-tecnicas.md).
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

type Timestamp = string
type Uuid = string

// ------------------------------------------------------------------ enums
export type MembershipRole = 'ADMIN' | 'RECEPTIONIST' | 'RESIDENT'
export type MembershipStatus = 'ACTIVE' | 'INVITED' | 'DISABLED'
export type CondominiumStatus = 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED'
export type PackageStatus = 'RECEIVED' | 'STORED' | 'DELIVERED' | 'RETURNED' | 'INCIDENT'
export type PackageEventType =
  | 'CREATED'
  | 'STATUS_CHANGED'
  | 'LOCATION_CHANGED'
  | 'PHOTO_ADDED'
  | 'DETAILS_UPDATED'
  | 'NOTE'
  | 'PICKUP_CODE_ISSUED'
  | 'PICKUP_CODE_REVOKED'
  | 'PICKUP_FAILED_ATTEMPT'
  | 'DELIVERED'
  | 'ANONYMIZED'
export type PickupStatus = 'ACTIVE' | 'USED' | 'REVOKED' | 'EXPIRED' | 'BLOCKED'
export type PickupMethod = 'QR_CODE' | 'PIN' | 'MANUAL'
export type ResidentRelationship = 'OWNER' | 'TENANT' | 'DEPENDENT' | 'OTHER'
export type NotificationChannel = 'IN_APP' | 'EMAIL' | 'WHATSAPP' | 'PUSH'
export type NotificationType =
  | 'PACKAGE_RECEIVED'
  | 'PACKAGE_DELIVERED'
  | 'PICKUP_CODE_ISSUED'
  | 'PACKAGE_REMINDER'
  | 'PACKAGE_INCIDENT'
export type NotificationStatus = 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED'

export type CondominiumSettings = {
  pickup_code_ttl_minutes: number
  pickup_max_attempts: number
  retention_days_delivered: number
  retention_days_notifications: number
  email_notifications_enabled: boolean
}

// ------------------------------------------------------------------- rows
export type CondominiumRow = {
  id: Uuid
  name: string
  slug: string
  cnpj: string | null
  address_line: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  phone: string | null
  email: string | null
  timezone: string
  status: CondominiumStatus
  settings: Json
  package_seq: number
  created_by: Uuid | null
  created_at: Timestamp
  updated_at: Timestamp
}

export type ProfileRow = {
  id: Uuid
  full_name: string
  email: string | null
  phone: string | null
  avatar_path: string | null
  created_at: Timestamp
  updated_at: Timestamp
}

export type PlatformAdminRow = {
  user_id: Uuid
  created_at: Timestamp
}

export type MembershipRow = {
  id: Uuid
  condominium_id: Uuid
  user_id: Uuid
  role: MembershipRole
  status: MembershipStatus
  created_by: Uuid | null
  created_at: Timestamp
  updated_at: Timestamp
}

export type BuildingRow = {
  id: Uuid
  condominium_id: Uuid
  name: string
  code: string | null
  sort_order: number
  created_at: Timestamp
  updated_at: Timestamp
}

export type UnitRow = {
  id: Uuid
  condominium_id: Uuid
  building_id: Uuid
  identifier: string
  floor: number | null
  notes: string | null
  created_at: Timestamp
  updated_at: Timestamp
}

export type UnitResidentRow = {
  id: Uuid
  condominium_id: Uuid
  unit_id: Uuid
  user_id: Uuid | null
  full_name: string
  document_last4: string | null
  phone: string | null
  email: string | null
  relationship: ResidentRelationship
  is_primary: boolean
  notifications_enabled: boolean
  active: boolean
  created_at: Timestamp
  updated_at: Timestamp
}

export type StorageLocationRow = {
  id: Uuid
  condominium_id: Uuid
  code: string
  name: string
  description: string | null
  capacity: number | null
  active: boolean
  created_at: Timestamp
  updated_at: Timestamp
}

export type PackageRow = {
  id: Uuid
  condominium_id: Uuid
  package_number: number
  building_id: Uuid
  unit_id: Uuid
  recipient_resident_id: Uuid | null
  recipient_name: string
  carrier: string
  tracking_code: string | null
  description: string | null
  notes: string | null
  photo_path: string | null
  storage_location_id: Uuid | null
  status: PackageStatus
  received_at: Timestamp
  received_by: Uuid
  delivered_at: Timestamp | null
  delivered_by: Uuid | null
  delivered_to_name: string | null
  pickup_method: PickupMethod | null
  closed_at: Timestamp | null
  anonymized_at: Timestamp | null
  created_at: Timestamp
  updated_at: Timestamp
}

export type PackageEventRow = {
  id: Uuid
  condominium_id: Uuid
  package_id: Uuid
  event_type: PackageEventType
  from_status: PackageStatus | null
  to_status: PackageStatus | null
  data: Json
  actor_id: Uuid | null
  created_at: Timestamp
}

/** Colunas legíveis pela API (hashes NUNCA são expostos). */
export type PickupAuthorizationRow = {
  id: Uuid
  condominium_id: Uuid
  package_id: Uuid
  unit_id: Uuid
  issued_by: Uuid
  authorized_name: string | null
  authorized_document_last4: string | null
  status: PickupStatus
  expires_at: Timestamp
  failed_attempts: number
  max_attempts: number
  used_at: Timestamp | null
  used_by: Uuid | null
  used_method: PickupMethod | null
  revoked_at: Timestamp | null
  created_at: Timestamp
  updated_at: Timestamp
}

export type NotificationLogRow = {
  id: Uuid
  condominium_id: Uuid
  package_id: Uuid | null
  recipient_user_id: Uuid | null
  recipient_resident_id: Uuid | null
  channel: NotificationChannel
  type: NotificationType
  title: string
  body: string
  status: NotificationStatus
  provider: string | null
  provider_message_id: string | null
  error: string | null
  attempts: number
  read_at: Timestamp | null
  sent_at: Timestamp | null
  created_at: Timestamp
}

export type AuditLogRow = {
  id: number
  condominium_id: Uuid | null
  actor_id: Uuid | null
  action: string
  entity: string
  entity_id: Uuid | null
  data: Json
  created_at: Timestamp
}

export type PackageStatusTransitionRow = {
  from_status: PackageStatus
  to_status: PackageStatus
}

// ------------------------------------------------------ inserts / updates
type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>
type Never<T> = { [K in keyof T]?: never }

type Rel = {
  foreignKeyName: string
  columns: string[]
  isOneToOne: boolean
  referencedRelation: string
  referencedColumns: string[]
}

type Table<R, I, U, Relationships extends Rel[] = []> = {
  Row: R
  Insert: I
  Update: U
  Relationships: Relationships
}

type Auto = 'id' | 'created_at' | 'updated_at'

export type Database = {
  __InternalSupabase: { PostgrestVersion: '17.1' }
  public: {
    Tables: {
      condominiums: Table<
        CondominiumRow,
        Optional<
          Omit<CondominiumRow, 'package_seq'>,
          Auto | 'cnpj' | 'address_line' | 'city' | 'state' | 'postal_code' | 'phone' | 'email' | 'timezone' | 'status' | 'settings' | 'created_by'
        >,
        Partial<Pick<CondominiumRow, 'name' | 'cnpj' | 'address_line' | 'city' | 'state' | 'postal_code' | 'phone' | 'email' | 'timezone' | 'settings' | 'status'>>
      >
      profiles: Table<ProfileRow, Never<ProfileRow>, Partial<Pick<ProfileRow, 'full_name' | 'phone' | 'avatar_path'>>>
      platform_admins: Table<PlatformAdminRow, Never<PlatformAdminRow>, Never<PlatformAdminRow>>
      memberships: Table<
        MembershipRow,
        Optional<MembershipRow, Auto | 'status' | 'created_by'>,
        Partial<Pick<MembershipRow, 'role' | 'status'>>,
        [
          { foreignKeyName: 'memberships_created_by_fkey'; columns: ['created_by']; isOneToOne: false; referencedRelation: 'profiles'; referencedColumns: ['id'] },
          { foreignKeyName: 'memberships_user_id_fkey'; columns: ['user_id']; isOneToOne: false; referencedRelation: 'profiles'; referencedColumns: ['id'] },
          { foreignKeyName: 'memberships_condominium_id_fkey'; columns: ['condominium_id']; isOneToOne: false; referencedRelation: 'condominiums'; referencedColumns: ['id'] },
        ]
      >
      buildings: Table<BuildingRow, Optional<BuildingRow, Auto | 'code' | 'sort_order'>, Partial<Omit<BuildingRow, 'id' | 'condominium_id'>>>
      units: Table<
        UnitRow,
        Optional<UnitRow, Auto | 'floor' | 'notes'>,
        Partial<Omit<UnitRow, 'id' | 'condominium_id'>>,
        [
          { foreignKeyName: 'units_building_id_condominium_id_fkey'; columns: ['building_id', 'condominium_id']; isOneToOne: false; referencedRelation: 'buildings'; referencedColumns: ['id', 'condominium_id'] },
        ]
      >
      unit_residents: Table<
        UnitResidentRow,
        Optional<UnitResidentRow, Auto | 'user_id' | 'document_last4' | 'phone' | 'email' | 'relationship' | 'is_primary' | 'notifications_enabled' | 'active'>,
        Partial<Omit<UnitResidentRow, 'id' | 'condominium_id'>>,
        [
          { foreignKeyName: 'unit_residents_unit_id_condominium_id_fkey'; columns: ['unit_id', 'condominium_id']; isOneToOne: false; referencedRelation: 'units'; referencedColumns: ['id', 'condominium_id'] },
        ]
      >
      storage_locations: Table<
        StorageLocationRow,
        Optional<StorageLocationRow, Auto | 'description' | 'capacity' | 'active'>,
        Partial<Omit<StorageLocationRow, 'id' | 'condominium_id'>>
      >
      packages: Table<
        PackageRow,
        Pick<PackageRow, 'condominium_id' | 'building_id' | 'unit_id' | 'recipient_name' | 'carrier'> &
          Partial<Pick<PackageRow, 'recipient_resident_id' | 'tracking_code' | 'description' | 'notes' | 'photo_path' | 'storage_location_id' | 'status'>>,
        Partial<Pick<PackageRow, 'recipient_resident_id' | 'recipient_name' | 'carrier' | 'tracking_code' | 'description' | 'notes' | 'photo_path' | 'storage_location_id'>>,
        [
          { foreignKeyName: 'packages_unit_id_building_id_condominium_id_fkey'; columns: ['unit_id', 'building_id', 'condominium_id']; isOneToOne: false; referencedRelation: 'units'; referencedColumns: ['id', 'building_id', 'condominium_id'] },
          { foreignKeyName: 'packages_building_id_condominium_id_fkey'; columns: ['building_id', 'condominium_id']; isOneToOne: false; referencedRelation: 'buildings'; referencedColumns: ['id', 'condominium_id'] },
          { foreignKeyName: 'packages_storage_location_id_condominium_id_fkey'; columns: ['storage_location_id', 'condominium_id']; isOneToOne: false; referencedRelation: 'storage_locations'; referencedColumns: ['id', 'condominium_id'] },
          { foreignKeyName: 'packages_recipient_resident_id_unit_id_fkey'; columns: ['recipient_resident_id', 'unit_id']; isOneToOne: false; referencedRelation: 'unit_residents'; referencedColumns: ['id', 'unit_id'] },
        ]
      >
      package_events: Table<
        PackageEventRow,
        Pick<PackageEventRow, 'condominium_id' | 'package_id' | 'actor_id'> & { event_type: 'NOTE'; data?: Json },
        Never<PackageEventRow>
      >
      pickup_authorizations: Table<PickupAuthorizationRow, Never<PickupAuthorizationRow>, Never<PickupAuthorizationRow>>
      notification_logs: Table<NotificationLogRow, Never<NotificationLogRow>, Pick<Partial<NotificationLogRow>, 'read_at'>>
      audit_logs: Table<AuditLogRow, Never<AuditLogRow>, Never<AuditLogRow>>
      package_status_transitions: Table<PackageStatusTransitionRow, Never<PackageStatusTransitionRow>, Never<PackageStatusTransitionRow>>
    }
    Views: { [_ in never]: never }
    Functions: {
      change_package_status: {
        Args: { p_package_id: Uuid; p_to_status: PackageStatus; p_storage_location_id?: Uuid | null; p_note?: string | null }
        Returns: PackageRow
      }
      create_pickup_authorization: {
        Args: { p_package_id: Uuid; p_authorized_name?: string | null; p_authorized_document_last4?: string | null; p_ttl_minutes?: number | null }
        Returns: { authorization_id: Uuid; token: string; pin: string; expires_at: Timestamp }[]
      }
      revoke_pickup_authorization: { Args: { p_authorization_id: Uuid }; Returns: undefined }
      lookup_pickup_token: { Args: { p_condominium_id: Uuid; p_token: string }; Returns: Json }
      confirm_pickup: {
        Args: {
          p_condominium_id: Uuid
          p_method: PickupMethod
          p_token?: string | null
          p_package_id?: Uuid | null
          p_pin?: string | null
          p_delivered_to_name?: string | null
          p_note?: string | null
        }
        Returns: Json
      }
      mark_all_notifications_read: { Args: Record<string, never>; Returns: number }
    }
    Enums: {
      membership_role: MembershipRole
      membership_status: MembershipStatus
      condominium_status: CondominiumStatus
      package_status: PackageStatus
      package_event_type: PackageEventType
      pickup_status: PickupStatus
      pickup_method: PickupMethod
      resident_relationship: ResidentRelationship
      notification_channel: NotificationChannel
      notification_type: NotificationType
      notification_status: NotificationStatus
    }
    CompositeTypes: { [_ in never]: never }
  }
}
