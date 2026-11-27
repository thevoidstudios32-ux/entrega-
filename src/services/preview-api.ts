import type { MembershipRole } from '@/types/database'
import type { UserContext } from '@/types/domain'
import { PreviewModeError, type EntregaiApi } from './api'
import {
  DEMO_CONDO_ID,
  DEMO_USER_IDS,
  demoBuildings,
  demoCondominium,
  demoEvents,
  demoLocations,
  demoNotifications,
  demoPackages,
  demoResidents,
  demoStaff,
  demoUnits,
} from './preview-data'

const STORAGE_KEY = 'entregai.preview.role'
const listeners = new Set<(userId: string | null, event: string) => void>()
/** Fallback em memória quando o navegador bloqueia o armazenamento. */
let memoryRole: MembershipRole | null = null

function readRole(): MembershipRole | null {
  try {
    const v = sessionStorage.getItem(STORAGE_KEY)
    if (v === 'ADMIN' || v === 'RECEPTIONIST' || v === 'RESIDENT') return v
  } catch {
    /* armazenamento indisponível */
  }
  return memoryRole
}

function notify() {
  const role = readRole()
  listeners.forEach((l) => l(role ? DEMO_USER_IDS[role] : null, role ? 'SIGNED_IN' : 'SIGNED_OUT'))
}

/** Entra na prévia com um papel (somente leitura, dados fictícios). */
export function enterPreview(role: MembershipRole): void {
  memoryRole = role
  try {
    sessionStorage.setItem(STORAGE_KEY, role)
  } catch {
    /* armazenamento indisponível: a prévia funciona apenas nesta navegação */
  }
  notify()
}

const delay = <T,>(value: T): Promise<T> => new Promise((r) => setTimeout(() => r(value), 120))
const denied = (): Promise<never> => Promise.reject(new PreviewModeError())

function residentUnitIds(): string[] {
  return readRole() === 'RESIDENT' ? demoResidents.filter((r) => r.user_id === DEMO_USER_IDS.RESIDENT).map((r) => r.unit_id) : []
}

export const previewApi: EntregaiApi = {
  mode: 'preview',

  getCurrentUserId: async () => {
    const role = readRole()
    return role ? DEMO_USER_IDS[role] : null
  },
  onAuthStateChange(cb) {
    listeners.add(cb)
    return () => listeners.delete(cb)
  },
  signIn: denied,
  async signOut() {
    memoryRole = null
    try {
      sessionStorage.removeItem(STORAGE_KEY)
    } catch {
      /* ignore */
    }
    notify()
  },
  requestPasswordReset: denied,
  updatePassword: denied,
  async loadUserContext(): Promise<UserContext> {
    const role = readRole() ?? 'RESIDENT'
    const names: Record<MembershipRole, string> = {
      ADMIN: 'Síndica Exemplo',
      RECEPTIONIST: 'Porteiro Demonstração',
      RESIDENT: demoResidents[0]!.full_name,
    }
    return delay({
      profile: {
        id: DEMO_USER_IDS[role],
        full_name: names[role],
        email: 'demonstracao@exemplo.invalid',
        phone: null,
        avatar_path: null,
        created_at: demoCondominium.created_at,
        updated_at: demoCondominium.updated_at,
      },
      isSuperadmin: false,
      memberships: [
        {
          id: `preview-${role}`,
          role,
          condominium: { id: DEMO_CONDO_ID, name: demoCondominium.name, slug: demoCondominium.slug, city: demoCondominium.city, state: demoCondominium.state },
        },
      ],
    })
  },

  getCondominium: async () => delay(demoCondominium),
  listCondominiums: async () => delay([demoCondominium]),
  createCondominium: denied,
  updateCondominiumSettings: denied,
  listBuildings: async () => delay(demoBuildings),
  createBuilding: denied,
  listUnits: async () => delay(demoUnits),
  createUnit: denied,
  listResidents: async (_c, opts) => delay(opts?.unitId ? demoResidents.filter((r) => r.unit_id === opts.unitId) : demoResidents),
  createResident: denied,
  listStaff: async () => delay(demoStaff),
  listStorageLocations: async () => delay(demoLocations),
  createStorageLocation: denied,

  async getPackageStats() {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    return delay({
      awaitingPickup: demoPackages.filter((p) => p.status === 'RECEIVED' || p.status === 'STORED').length,
      receivedToday: demoPackages.filter((p) => new Date(p.received_at) >= today).length,
      deliveredToday: demoPackages.filter((p) => p.delivered_at && new Date(p.delivered_at) >= today).length,
      incidents: demoPackages.filter((p) => p.status === 'INCIDENT').length,
    })
  },
  async listPackages(_c, filters) {
    const units = residentUnitIds()
    const term = filters?.search?.trim().toLowerCase() ?? ''
    return delay(
      demoPackages
        .filter((p) => units.length === 0 || units.includes(p.unit_id))
        .filter((p) => !filters?.statuses?.length || filters.statuses.includes(p.status))
        .filter(
          (p) =>
            !term ||
            p.recipient_name.toLowerCase().includes(term) ||
            p.carrier.toLowerCase().includes(term) ||
            String(p.package_number).includes(term.replace('#', '')),
        )
        .slice(0, filters?.limit ?? 100),
    )
  },
  async getPackage(id) {
    const pkg = demoPackages.find((p) => p.id === id)
    return delay(pkg ? { ...pkg, events: demoEvents(pkg), activeAuthorization: null } : null)
  },
  receivePackage: denied,
  changePackageStatus: denied,
  updatePackageLocation: denied,
  addPackageNote: denied,
  getPhotoUrl: async () => null,

  createPickupCode: denied,
  revokePickupCode: denied,
  listPickupAuthorizations: async () => delay([]),
  lookupPickupToken: denied,
  confirmPickup: denied,

  listNotifications: async () => delay(readRole() === 'RESIDENT' ? demoNotifications : []),
  markNotificationRead: denied,
  markAllNotificationsRead: denied,
}
