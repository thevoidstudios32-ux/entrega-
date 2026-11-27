/**
 * Contrato da camada de dados. Há duas implementações:
 *  - supabase-api.ts: integração real (Auth, PostgREST, RPCs, Storage);
 *  - preview-api.ts: DADOS DEMONSTRATIVOS em memória, somente leitura, usada
 *    apenas para navegar pela interface quando o Supabase não está configurado.
 */
import type { CondominiumSettings, PackageStatus, PickupAuthorizationRow, PickupMethod, ResidentRelationship } from '@/types/database'
import type { ReceivePackageData } from '@/lib/validation'
import type {
  BuildingRow,
  CondominiumRow,
  IssuedPickupCode,
  NotificationLogRow,
  PackageDetails,
  PackageListItem,
  PackageStats,
  PickupLookup,
  PickupResult,
  ResidentWithUnit,
  StaffMember,
  StorageLocationRow,
  UnitWithBuilding,
  UserContext,
} from '@/types/domain'

export interface PackageFilters {
  statuses?: PackageStatus[]
  search?: string
  limit?: number
}

export interface ConfirmPickupParams {
  method: PickupMethod
  token?: string
  packageId?: string
  pin?: string
  deliveredToName?: string
  note?: string
}

export interface ResidentInput {
  unitId: string
  fullName: string
  email: string | null
  phone: string | null
  relationship: ResidentRelationship
  documentLast4: string | null
}

export interface EntregaiApi {
  readonly mode: 'supabase' | 'preview'

  // ---------------------------------------------------------------- auth
  getCurrentUserId(): Promise<string | null>
  onAuthStateChange(callback: (userId: string | null, event: string) => void): () => void
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  requestPasswordReset(email: string, redirectTo: string): Promise<void>
  updatePassword(password: string): Promise<void>
  loadUserContext(userId: string): Promise<UserContext>

  // --------------------------------------------------------- condomínio
  getCondominium(condominiumId: string): Promise<CondominiumRow | null>
  listCondominiums(): Promise<CondominiumRow[]>
  createCondominium(input: { name: string; slug: string; city: string | null; state: string | null }): Promise<void>
  updateCondominiumSettings(condominiumId: string, settings: CondominiumSettings): Promise<void>
  listBuildings(condominiumId: string): Promise<BuildingRow[]>
  createBuilding(condominiumId: string, input: { name: string; code: string | null }): Promise<void>
  listUnits(condominiumId: string): Promise<UnitWithBuilding[]>
  createUnit(condominiumId: string, input: { buildingId: string; identifier: string; floor: number | null }): Promise<void>
  listResidents(condominiumId: string, opts?: { unitId?: string }): Promise<ResidentWithUnit[]>
  createResident(condominiumId: string, input: ResidentInput): Promise<void>
  listStaff(condominiumId: string): Promise<StaffMember[]>
  listStorageLocations(condominiumId: string): Promise<StorageLocationRow[]>
  createStorageLocation(condominiumId: string, input: { code: string; name: string; description: string | null }): Promise<void>

  // ----------------------------------------------------------- encomendas
  getPackageStats(condominiumId: string): Promise<PackageStats>
  listPackages(condominiumId: string, filters?: PackageFilters): Promise<PackageListItem[]>
  getPackage(packageId: string): Promise<PackageDetails | null>
  receivePackage(condominiumId: string, data: ReceivePackageData, photo: File | null): Promise<{ id: string; packageNumber: number }>
  changePackageStatus(packageId: string, to: PackageStatus, opts?: { storageLocationId?: string | null; note?: string | null }): Promise<void>
  updatePackageLocation(packageId: string, storageLocationId: string | null): Promise<void>
  addPackageNote(condominiumId: string, packageId: string, text: string): Promise<void>
  getPhotoUrl(path: string): Promise<string | null>

  // -------------------------------------------------------------- retirada
  createPickupCode(packageId: string, authorizedName?: string | null): Promise<IssuedPickupCode>
  revokePickupCode(authorizationId: string): Promise<void>
  listPickupAuthorizations(condominiumId: string): Promise<PickupAuthorizationRow[]>
  lookupPickupToken(condominiumId: string, token: string): Promise<PickupLookup>
  confirmPickup(condominiumId: string, params: ConfirmPickupParams): Promise<PickupResult>

  // ---------------------------------------------------------- notificações
  listNotifications(limit?: number): Promise<NotificationLogRow[]>
  markNotificationRead(id: string): Promise<void>
  markAllNotificationsRead(): Promise<void>
}

/** Erro amigável para exibir ao usuário. */
export class ApiError extends Error {
  readonly code: string | undefined

  constructor(message: string, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
}

export class PreviewModeError extends ApiError {
  constructor() {
    super('Ação indisponível no modo prévia: nenhum dado é salvo. Configure o Supabase para usar o sistema.', 'PREVIEW')
  }
}
