import type {
  BuildingRow,
  CondominiumRow,
  MembershipRole,
  NotificationLogRow,
  PackageEventRow,
  PackageRow,
  PickupAuthorizationRow,
  ProfileRow,
  StorageLocationRow,
  UnitResidentRow,
  UnitRow,
} from './database'

/** Papel efetivo na aplicação (SUPERADMIN é papel de plataforma). */
export type AppRole = 'SUPERADMIN' | MembershipRole

export interface CondominiumSummary {
  id: string
  name: string
  slug: string
  city: string | null
  state: string | null
}

export interface MembershipWithCondominium {
  id: string
  role: MembershipRole
  condominium: CondominiumSummary
}

export interface UserContext {
  profile: ProfileRow
  isSuperadmin: boolean
  memberships: MembershipWithCondominium[]
}

export interface PackageListItem extends PackageRow {
  unit: Pick<UnitRow, 'id' | 'identifier'> | null
  building: Pick<BuildingRow, 'id' | 'name'> | null
  storage_location: Pick<StorageLocationRow, 'id' | 'code' | 'name'> | null
}

export interface PackageDetails extends PackageListItem {
  events: PackageEventRow[]
  activeAuthorization: PickupAuthorizationRow | null
}

export interface UnitWithBuilding extends UnitRow {
  building: Pick<BuildingRow, 'id' | 'name'> | null
}

export interface ResidentWithUnit extends UnitResidentRow {
  unit: (Pick<UnitRow, 'id' | 'identifier'> & { building: Pick<BuildingRow, 'id' | 'name'> | null }) | null
}

export interface StaffMember {
  membership_id: string
  user_id: string
  role: MembershipRole
  status: string
  full_name: string
  email: string | null
}

export interface PackageStats {
  awaitingPickup: number
  receivedToday: number
  deliveredToday: number
  incidents: number
}

export interface IssuedPickupCode {
  authorizationId: string
  token: string
  pin: string
  expiresAt: string
}

export type PickupResultReason =
  | 'RATE_LIMITED'
  | 'INVALID_FORMAT'
  | 'NOT_FOUND'
  | 'NO_ACTIVE_CODE'
  | 'MANUAL_REQUIRES_NAME_AND_NOTE'
  | 'INVALID_METHOD'
  | 'ALREADY_USED'
  | 'REVOKED'
  | 'EXPIRED'
  | 'BLOCKED'
  | 'INVALID_PIN'
  | 'PACKAGE_NOT_FOUND'
  | 'PACKAGE_NOT_AVAILABLE'
  | 'NOTE_TOO_LONG'

export interface PickupResult {
  ok: boolean
  reason?: PickupResultReason
  remaining_attempts?: number
  package_id?: string
  package_number?: number
  delivered_to_name?: string
}

export interface PickupLookup {
  ok: boolean
  reason?: string | null
  authorization_id?: string
  authorized_name?: string | null
  expires_at?: string
  package?: Pick<PackageRow, 'id' | 'package_number' | 'status' | 'recipient_name' | 'carrier' | 'unit_id'>
}

export type { CondominiumRow, NotificationLogRow, StorageLocationRow, BuildingRow }
