import type { PickupAuthorizationRow } from '@/types/database'
import type {
  BuildingRow,
  CondominiumRow,
  MembershipWithCondominium,
  NotificationLogRow,
  PackageDetails,
  PackageListItem,
  PickupLookup,
  PickupResult,
  ResidentWithUnit,
  StaffMember,
  StorageLocationRow,
  UnitWithBuilding,
} from '@/types/domain'
import type { TypedSupabaseClient } from '@/lib/supabase'
import { ApiError, type EntregaiApi } from './api'
import { toApiError } from './errors'

const PHOTO_BUCKET = 'package-photos'
const SIGNED_URL_TTL_SECONDS = 300

const PACKAGE_SELECT =
  '*, unit:units(id, identifier), building:buildings(id, name), storage_location:storage_locations(id, code, name)'

const PICKUP_COLUMNS =
  'id, condominium_id, package_id, unit_id, issued_by, authorized_name, authorized_document_last4, status, expires_at, failed_attempts, max_attempts, used_at, used_by, used_method, revoked_at, created_at, updated_at'

/** Resultado obrigatório: lança erro se houver falha ou ausência de dados. */
function check<T>(result: { data: T | null; error: unknown }): NonNullable<T> {
  if (result.error) throw toApiError(result.error)
  if (result.data === null || result.data === undefined) throw new ApiError('Resposta vazia do servidor.')
  return result.data as NonNullable<T>
}

/** Resultado opcional (maybeSingle). */
function maybe<T>(result: { data: T | null; error: unknown }): T | null {
  if (result.error) throw toApiError(result.error)
  return result.data
}

/** Operação de escrita sem retorno relevante. */
function ok(result: { error: unknown }): void {
  if (result.error) throw toApiError(result.error)
}

function startOfTodayIso(): string {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.toISOString()
}

function photoExtension(file: File): string {
  if (file.type === 'image/png') return 'png'
  if (file.type === 'image/webp') return 'webp'
  return 'jpg'
}

/** Remove caracteres especiais do filtro de busca usado em .or() do PostgREST. */
function sanitizeSearch(term: string): string {
  return term.replace(/[^\p{L}\p{N}\s\-#]/gu, '').trim().slice(0, 60)
}

export function createSupabaseApi(sb: TypedSupabaseClient): EntregaiApi {
  return {
    mode: 'supabase',

    // ------------------------------------------------------------ auth
    async getCurrentUserId() {
      const { data } = await sb.auth.getSession()
      return data.session?.user.id ?? null
    },

    onAuthStateChange(callback) {
      const { data } = sb.auth.onAuthStateChange((event, session) => callback(session?.user.id ?? null, event))
      return () => data.subscription.unsubscribe()
    },

    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password })
      if (error) throw toApiError(error)
    },

    async signOut() {
      const { error } = await sb.auth.signOut()
      if (error) throw toApiError(error)
    },

    async requestPasswordReset(email, redirectTo) {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo })
      if (error) throw toApiError(error)
    },

    async updatePassword(password) {
      const { error } = await sb.auth.updateUser({ password })
      if (error) throw toApiError(error)
    },

    async loadUserContext(userId) {
      const [profile, admin, memberships] = await Promise.all([
        sb.from('profiles').select('*').eq('id', userId).single(),
        sb.from('platform_admins').select('user_id').eq('user_id', userId).maybeSingle(),
        sb
          .from('memberships')
          .select('id, role, condominium:condominiums(id, name, slug, city, state)')
          .eq('user_id', userId)
          .eq('status', 'ACTIVE')
          .overrideTypes<MembershipWithCondominium[], { merge: false }>(),
      ])
      return {
        profile: check(profile),
        isSuperadmin: Boolean(maybe(admin)),
        memberships: check(memberships).filter((m) => m.condominium !== null),
      }
    },

    // ------------------------------------------------------ condomínio
    async getCondominium(id) {
      return maybe(await sb.from('condominiums').select('*').eq('id', id).maybeSingle())
    },

    async listCondominiums() {
      return check(await sb.from('condominiums').select('*').order('name')) as CondominiumRow[]
    },

    async createCondominium(input) {
      ok(await sb.from('condominiums').insert(input))
    },

    async updateCondominiumSettings(id, settings) {
      ok(await sb.from('condominiums').update({ settings: { ...settings } }).eq('id', id))
    },

    async listBuildings(condominiumId) {
      return check(
        await sb.from('buildings').select('*').eq('condominium_id', condominiumId).order('sort_order').order('name'),
      ) as BuildingRow[]
    },

    async createBuilding(condominiumId, input) {
      ok(await sb.from('buildings').insert({ condominium_id: condominiumId, name: input.name, code: input.code }))
    },

    async listUnits(condominiumId) {
      return check(
        await sb
          .from('units')
          .select('*, building:buildings(id, name)')
          .eq('condominium_id', condominiumId)
          .order('identifier')
          .overrideTypes<UnitWithBuilding[], { merge: false }>(),
      )
    },

    async createUnit(condominiumId, input) {
      ok(
        await sb.from('units').insert({
          condominium_id: condominiumId,
          building_id: input.buildingId,
          identifier: input.identifier,
          floor: input.floor,
        }),
      )
    },

    async listResidents(condominiumId, opts) {
      let q = sb
        .from('unit_residents')
        .select('*, unit:units(id, identifier, building:buildings(id, name))')
        .eq('condominium_id', condominiumId)
        .eq('active', true)
        .order('full_name')
      if (opts?.unitId) q = q.eq('unit_id', opts.unitId)
      return check(await q.overrideTypes<ResidentWithUnit[], { merge: false }>())
    },

    async createResident(condominiumId, input) {
      ok(
        await sb.from('unit_residents').insert({
          condominium_id: condominiumId,
          unit_id: input.unitId,
          full_name: input.fullName,
          email: input.email,
          phone: input.phone,
          relationship: input.relationship,
          document_last4: input.documentLast4,
        }),
      )
    },

    async listStaff(condominiumId) {
      const rows = check(
        await sb
          .from('memberships')
          .select('id, user_id, role, status, profile:profiles!memberships_user_id_fkey(full_name, email)')
          .eq('condominium_id', condominiumId)
          .in('role', ['ADMIN', 'RECEPTIONIST'])
          .overrideTypes<
            { id: string; user_id: string; role: StaffMember['role']; status: string; profile: { full_name: string; email: string | null } | null }[],
            { merge: false }
          >(),
      )
      return rows.map<StaffMember>((r) => ({
        membership_id: r.id,
        user_id: r.user_id,
        role: r.role,
        status: r.status,
        full_name: r.profile?.full_name || 'Sem nome',
        email: r.profile?.email ?? null,
      }))
    },

    async listStorageLocations(condominiumId) {
      return check(
        await sb.from('storage_locations').select('*').eq('condominium_id', condominiumId).order('code'),
      ) as StorageLocationRow[]
    },

    async createStorageLocation(condominiumId, input) {
      ok(await sb.from('storage_locations').insert({ condominium_id: condominiumId, ...input }))
    },

    // -------------------------------------------------------- encomendas
    async getPackageStats(condominiumId) {
      const today = startOfTodayIso()
      const count = async (build: (q: ReturnType<typeof base>) => ReturnType<typeof base>) => {
        const { count: n, error } = await build(base())
        if (error) throw toApiError(error)
        return n ?? 0
      }
      const base = () => sb.from('packages').select('id', { count: 'exact', head: true }).eq('condominium_id', condominiumId)
      const [awaitingPickup, receivedToday, deliveredToday, incidents] = await Promise.all([
        count((q) => q.in('status', ['RECEIVED', 'STORED'])),
        count((q) => q.gte('received_at', today)),
        count((q) => q.eq('status', 'DELIVERED').gte('delivered_at', today)),
        count((q) => q.eq('status', 'INCIDENT')),
      ])
      return { awaitingPickup, receivedToday, deliveredToday, incidents }
    },

    async listPackages(condominiumId, filters) {
      let q = sb
        .from('packages')
        .select(PACKAGE_SELECT)
        .eq('condominium_id', condominiumId)
        .order('received_at', { ascending: false })
        .limit(filters?.limit ?? 100)
      if (filters?.statuses?.length) q = q.in('status', filters.statuses)
      const term = filters?.search ? sanitizeSearch(filters.search) : ''
      if (term) {
        const num = Number(term.replace('#', ''))
        const ors = [`recipient_name.ilike.%${term}%`, `carrier.ilike.%${term}%`, `tracking_code.ilike.%${term}%`]
        if (Number.isInteger(num) && num > 0) ors.push(`package_number.eq.${num}`)
        q = q.or(ors.join(','))
      }
      return check(await q.overrideTypes<PackageListItem[], { merge: false }>())
    },

    async getPackage(packageId) {
      const pkg = maybe(
        await sb.from('packages').select(PACKAGE_SELECT).eq('id', packageId).maybeSingle().overrideTypes<PackageListItem | null, { merge: false }>(),
      )
      if (!pkg) return null
      const [events, auth] = await Promise.all([
        sb.from('package_events').select('*').eq('package_id', packageId).order('created_at', { ascending: true }),
        sb
          .from('pickup_authorizations')
          .select(PICKUP_COLUMNS)
          .eq('package_id', packageId)
          .eq('status', 'ACTIVE')
          .maybeSingle()
          .overrideTypes<PickupAuthorizationRow | null, { merge: false }>(),
      ])
      const details: PackageDetails = { ...pkg, events: check(events), activeAuthorization: maybe(auth) }
      return details
    },

    async receivePackage(condominiumId, data, photo) {
      let photoPath: string | null = null
      if (photo) {
        photoPath = `${condominiumId}/${new Date().getFullYear()}/${crypto.randomUUID()}.${photoExtension(photo)}`
        const { error } = await sb.storage.from(PHOTO_BUCKET).upload(photoPath, photo, {
          contentType: photo.type,
          upsert: false,
        })
        if (error) throw new ApiError(`Falha ao enviar a foto: ${error.message}`)
      }
      const inserted = check(
        await sb
          .from('packages')
          .insert({
            condominium_id: condominiumId,
            building_id: data.buildingId,
            unit_id: data.unitId,
            recipient_resident_id: data.recipientResidentId,
            recipient_name: data.recipientName,
            carrier: data.carrier,
            tracking_code: data.trackingCode,
            description: data.description,
            notes: data.notes,
            photo_path: photoPath,
            storage_location_id: data.storageLocationId,
            status: data.storageLocationId ? 'STORED' : 'RECEIVED',
          })
          .select('id, package_number')
          .single()
          .overrideTypes<{ id: string; package_number: number }, { merge: false }>(),
      )
      return { id: inserted.id, packageNumber: inserted.package_number }
    },

    async changePackageStatus(packageId, to, opts) {
      ok(
        await sb.rpc('change_package_status', {
          p_package_id: packageId,
          p_to_status: to,
          p_storage_location_id: opts?.storageLocationId ?? null,
          p_note: opts?.note ?? null,
        }),
      )
    },

    async updatePackageLocation(packageId, storageLocationId) {
      ok(await sb.from('packages').update({ storage_location_id: storageLocationId }).eq('id', packageId))
    },

    async addPackageNote(condominiumId, packageId, text) {
      const userId = (await sb.auth.getUser()).data.user?.id
      if (!userId) throw new ApiError('Sessão expirada. Entre novamente.')
      ok(
        await sb.from('package_events').insert({
          condominium_id: condominiumId,
          package_id: packageId,
          event_type: 'NOTE',
          actor_id: userId,
          data: { text: text.slice(0, 500) },
        }),
      )
    },

    async getPhotoUrl(path) {
      const { data, error } = await sb.storage.from(PHOTO_BUCKET).createSignedUrl(path, SIGNED_URL_TTL_SECONDS)
      if (error) return null
      return data.signedUrl
    },

    // ----------------------------------------------------------- retirada
    async createPickupCode(packageId, authorizedName) {
      const rows = check(
        await sb.rpc('create_pickup_authorization', {
          p_package_id: packageId,
          p_authorized_name: authorizedName ?? null,
        }),
      )
      const row = rows[0]
      if (!row) throw new ApiError('Não foi possível gerar o código.')
      return { authorizationId: row.authorization_id, token: row.token, pin: row.pin, expiresAt: row.expires_at }
    },

    async revokePickupCode(authorizationId) {
      ok(await sb.rpc('revoke_pickup_authorization', { p_authorization_id: authorizationId }))
    },

    async listPickupAuthorizations(condominiumId) {
      return check(
        await sb
          .from('pickup_authorizations')
          .select(PICKUP_COLUMNS)
          .eq('condominium_id', condominiumId)
          .order('created_at', { ascending: false })
          .limit(50)
          .overrideTypes<PickupAuthorizationRow[], { merge: false }>(),
      )
    },

    async lookupPickupToken(condominiumId, token) {
      return check(await sb.rpc('lookup_pickup_token', { p_condominium_id: condominiumId, p_token: token })) as unknown as PickupLookup
    },

    async confirmPickup(condominiumId, p) {
      return check(
        await sb.rpc('confirm_pickup', {
          p_condominium_id: condominiumId,
          p_method: p.method,
          p_token: p.token ?? null,
          p_package_id: p.packageId ?? null,
          p_pin: p.pin ?? null,
          p_delivered_to_name: p.deliveredToName ?? null,
          p_note: p.note ?? null,
        }),
      ) as unknown as PickupResult
    },

    // ------------------------------------------------------- notificações
    async listNotifications(limit = 50) {
      const userId = (await sb.auth.getUser()).data.user?.id
      if (!userId) return []
      return check(
        await sb
          .from('notification_logs')
          .select('*')
          .eq('recipient_user_id', userId)
          .eq('channel', 'IN_APP')
          .order('created_at', { ascending: false })
          .limit(limit),
      ) as NotificationLogRow[]
    },

    async markNotificationRead(id) {
      ok(await sb.from('notification_logs').update({ read_at: new Date().toISOString() }).eq('id', id))
    },

    async markAllNotificationsRead() {
      ok(await sb.rpc('mark_all_notifications_read'))
    },
  }
}
