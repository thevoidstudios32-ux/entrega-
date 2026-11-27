/**
 * ⚠️ DADOS DEMONSTRATIVOS — FICTÍCIOS.
 * Usados exclusivamente no "modo prévia" (sem Supabase configurado) para
 * navegar pela interface. Não representam pessoas, empresas ou condomínios reais.
 */
import type { PackageEventRow, PackageStatus } from '@/types/database'
import type {
  BuildingRow,
  CondominiumRow,
  NotificationLogRow,
  PackageListItem,
  ResidentWithUnit,
  StaffMember,
  StorageLocationRow,
  UnitWithBuilding,
} from '@/types/domain'

/** Gera UUIDs v4 fictícios e determinísticos para a prévia. */
const demoId = (n: number) => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`

export const DEMO_CONDO_ID = demoId(0xc0d0)
export const DEMO_USER_IDS = {
  ADMIN: '00000000-0000-4000-8000-0000000000a1',
  RECEPTIONIST: '00000000-0000-4000-8000-0000000000b1',
  RESIDENT: '00000000-0000-4000-8000-0000000000c1',
} as const

const now = Date.now()
const minutesAgo = (m: number) => new Date(now - m * 60000).toISOString()
const ts = minutesAgo(60 * 24 * 30)

export const demoCondominium: CondominiumRow = {
  id: DEMO_CONDO_ID,
  name: 'Residencial Demonstração',
  slug: 'residencial-demonstracao',
  cnpj: null,
  address_line: 'Endereço fictício',
  city: 'Cidade Exemplo',
  state: 'SP',
  postal_code: null,
  phone: null,
  email: null,
  timezone: 'America/Sao_Paulo',
  status: 'ACTIVE',
  settings: {
    pickup_code_ttl_minutes: 4320,
    pickup_max_attempts: 5,
    retention_days_delivered: 365,
    retention_days_notifications: 180,
    email_notifications_enabled: false,
  },
  package_seq: 128,
  created_by: null,
  created_at: ts,
  updated_at: ts,
}

export const demoBuildings: BuildingRow[] = ['Bloco A', 'Bloco B'].map((name, i) => ({
  id: demoId(0x1000 + i),
  condominium_id: DEMO_CONDO_ID,
  name,
  code: name.slice(-1),
  sort_order: i,
  created_at: ts,
  updated_at: ts,
}))

export const demoUnits: UnitWithBuilding[] = demoBuildings.flatMap((b, bi) =>
  ['101', '102', '201', '202', '301'].map((identifier, ui) => ({
    id: demoId(0x2000 + bi * 100 + ui),
    condominium_id: DEMO_CONDO_ID,
    building_id: b.id,
    identifier,
    floor: Number(identifier[0]),
    notes: null,
    created_at: ts,
    updated_at: ts,
    building: { id: b.id, name: b.name },
  })),
)

const demoNames = [
  'Ana Exemplo', 'Bruno Demonstração', 'Carla Fictícia', 'Diego Teste', 'Elisa Modelo',
  'Fábio Amostra', 'Gabi Exemplo', 'Hugo Demonstração', 'Íris Fictícia', 'João Teste',
]

export const demoResidents: ResidentWithUnit[] = demoUnits.map((u, i) => ({
  id: demoId(0x3000 + i),
  condominium_id: DEMO_CONDO_ID,
  unit_id: u.id,
  user_id: i === 0 ? DEMO_USER_IDS.RESIDENT : null,
  full_name: demoNames[i % demoNames.length]!,
  document_last4: null,
  phone: null,
  email: null,
  relationship: 'OWNER',
  is_primary: true,
  notifications_enabled: true,
  active: true,
  created_at: ts,
  updated_at: ts,
  unit: { id: u.id, identifier: u.identifier, building: u.building },
}))

export const demoLocations: StorageLocationRow[] = [
  ['P1', 'Prateleira 1', 'Pacotes pequenos'],
  ['P2', 'Prateleira 2', 'Pacotes médios'],
  ['ARM', 'Armário refrigerado', 'Perecíveis'],
  ['CHÃO', 'Área de volumes grandes', null],
].map(([code, name, description], i) => ({
  id: demoId(0x4000 + i),
  condominium_id: DEMO_CONDO_ID,
  code: code!,
  name: name!,
  description: description ?? null,
  capacity: null,
  active: true,
  created_at: ts,
  updated_at: ts,
}))

export const demoStaff: StaffMember[] = [
  { membership_id: 'm1', user_id: DEMO_USER_IDS.ADMIN, role: 'ADMIN', status: 'ACTIVE', full_name: 'Síndica Exemplo', email: null },
  { membership_id: 'm2', user_id: DEMO_USER_IDS.RECEPTIONIST, role: 'RECEPTIONIST', status: 'ACTIVE', full_name: 'Porteiro Demonstração', email: null },
  { membership_id: 'm3', user_id: 'x', role: 'RECEPTIONIST', status: 'ACTIVE', full_name: 'Porteira Fictícia', email: null },
]

const carriers = ['Correios', 'Mercado Livre', 'Amazon', 'Shopee', 'Jadlog', 'Loggi']
const statuses: PackageStatus[] = ['RECEIVED', 'STORED', 'STORED', 'DELIVERED', 'STORED', 'RECEIVED', 'DELIVERED', 'INCIDENT', 'DELIVERED', 'STORED', 'RETURNED', 'STORED']

export const demoPackages: PackageListItem[] = statuses.map((status, i) => {
  const resident = demoResidents[i % 6 === 0 ? 0 : i % demoResidents.length]!
  const unit = demoUnits.find((u) => u.id === resident.unit_id)!
  const location = status === 'STORED' || status === 'INCIDENT' ? demoLocations[i % demoLocations.length]! : null
  const received = minutesAgo(15 + i * 170)
  const closed = status === 'DELIVERED' || status === 'RETURNED'
  return {
    id: demoId(0x5000 + i),
    condominium_id: DEMO_CONDO_ID,
    package_number: 128 - i,
    building_id: unit.building_id,
    unit_id: unit.id,
    recipient_resident_id: resident.id,
    recipient_name: resident.full_name,
    carrier: carriers[i % carriers.length]!,
    tracking_code: i % 2 === 0 ? `DEMO${String(1000 + i)}BR` : null,
    description: i % 3 === 0 ? 'Caixa média' : 'Envelope',
    notes: status === 'INCIDENT' ? 'Embalagem chegou danificada (exemplo).' : null,
    photo_path: null,
    storage_location_id: location?.id ?? null,
    status,
    received_at: received,
    received_by: DEMO_USER_IDS.RECEPTIONIST,
    delivered_at: status === 'DELIVERED' ? minutesAgo(10 + i * 100) : null,
    delivered_by: status === 'DELIVERED' ? DEMO_USER_IDS.RECEPTIONIST : null,
    delivered_to_name: status === 'DELIVERED' ? resident.full_name : null,
    pickup_method: status === 'DELIVERED' ? 'QR_CODE' : null,
    closed_at: closed ? received : null,
    anonymized_at: null,
    created_at: received,
    updated_at: received,
    unit: { id: unit.id, identifier: unit.identifier },
    building: unit.building,
    storage_location: location ? { id: location.id, code: location.code, name: location.name } : null,
  }
})

export function demoEvents(pkg: PackageListItem): PackageEventRow[] {
  const events: PackageEventRow[] = [
    {
      id: `${pkg.id}-e1`, condominium_id: DEMO_CONDO_ID, package_id: pkg.id, event_type: 'CREATED',
      from_status: null, to_status: 'RECEIVED', data: { carrier: pkg.carrier }, actor_id: DEMO_USER_IDS.RECEPTIONIST, created_at: pkg.received_at,
    },
  ]
  if (pkg.status !== 'RECEIVED') {
    events.push({
      id: `${pkg.id}-e2`, condominium_id: DEMO_CONDO_ID, package_id: pkg.id, event_type: pkg.status === 'DELIVERED' ? 'DELIVERED' : 'STATUS_CHANGED',
      from_status: 'RECEIVED', to_status: pkg.status, data: {}, actor_id: DEMO_USER_IDS.RECEPTIONIST, created_at: pkg.delivered_at ?? pkg.updated_at,
    })
  }
  return events
}

export const demoNotifications: NotificationLogRow[] = demoPackages
  .filter((p) => p.recipient_resident_id === demoResidents[0]!.id)
  .map((p, i) => ({
    id: demoId(0x6000 + i),
    condominium_id: DEMO_CONDO_ID,
    package_id: p.id,
    recipient_user_id: DEMO_USER_IDS.RESIDENT,
    recipient_resident_id: demoResidents[0]!.id,
    channel: 'IN_APP',
    type: 'PACKAGE_RECEIVED',
    title: 'Chegou uma encomenda para você',
    body: `Encomenda #${String(p.package_number).padStart(4, '0')} (${p.carrier}) recebida na portaria. (exemplo)`,
    status: 'SENT',
    provider: null,
    provider_message_id: null,
    error: null,
    attempts: 0,
    read_at: i > 0 ? p.received_at : null,
    sent_at: p.received_at,
    created_at: p.received_at,
  }))
