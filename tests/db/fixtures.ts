import { randomUUID } from 'node:crypto'
import { asAdmin, asUser, type Db } from './helpers'

export interface World {
  users: Record<
    'superadmin' | 'adminA' | 'receptionistA' | 'residentA1' | 'residentA2' | 'adminB' | 'receptionistB' | 'residentB1' | 'outsider',
    string
  >
  condoA: string
  condoB: string
  buildingA: string
  buildingB: string
  unitA101: string
  unitA102: string
  unitB101: string
  residentA1Row: string
  residentA2Row: string
  residentB1Row: string
  locationA: string
  locationB: string
}

let counter = 0

/**
 * Cria dois condomínios totalmente independentes (A e B) com equipe e
 * moradores. Cada chamada gera um mundo novo (ids e slugs únicos).
 */
export async function buildWorld(db: Db): Promise<World> {
  const tag = `${Date.now().toString(36)}${counter++}`
  const names = [
    'superadmin', 'adminA', 'receptionistA', 'residentA1', 'residentA2',
    'adminB', 'receptionistB', 'residentB1', 'outsider',
  ] as const
  const users = {} as World['users']
  for (const n of names) {
    const id = randomUUID()
    await asAdmin(db, `insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [
      id,
      `${n.toLowerCase()}.${tag}@teste.invalid`,
      JSON.stringify({ full_name: `Teste ${n}` }),
    ])
    users[n] = id
  }
  await asAdmin(db, `insert into public.platform_admins (user_id) values ($1)`, [users.superadmin])

  const condo = async (slug: string) =>
    (await asAdmin<{ id: string }>(db, `insert into public.condominiums (name, slug) values ($1, $2) returning id`, [`Condomínio ${slug}`, slug])).rows[0]!.id
  const condoA = await condo(`teste-a-${tag}`)
  const condoB = await condo(`teste-b-${tag}`)

  const member = (c: string, u: string, role: string) =>
    asAdmin(db, `insert into public.memberships (condominium_id, user_id, role) values ($1, $2, $3)`, [c, u, role])
  await member(condoA, users.adminA, 'ADMIN')
  await member(condoA, users.receptionistA, 'RECEPTIONIST')
  await member(condoA, users.residentA1, 'RESIDENT')
  await member(condoA, users.residentA2, 'RESIDENT')
  await member(condoB, users.adminB, 'ADMIN')
  await member(condoB, users.receptionistB, 'RECEPTIONIST')
  await member(condoB, users.residentB1, 'RESIDENT')

  const building = async (c: string) =>
    (await asAdmin<{ id: string }>(db, `insert into public.buildings (condominium_id, name) values ($1, 'Bloco 1') returning id`, [c])).rows[0]!.id
  const buildingA = await building(condoA)
  const buildingB = await building(condoB)

  const unit = async (c: string, b: string, ident: string) =>
    (await asAdmin<{ id: string }>(db, `insert into public.units (condominium_id, building_id, identifier) values ($1, $2, $3) returning id`, [c, b, ident])).rows[0]!.id
  const unitA101 = await unit(condoA, buildingA, '101')
  const unitA102 = await unit(condoA, buildingA, '102')
  const unitB101 = await unit(condoB, buildingB, '101')

  const resident = async (c: string, u: string, userId: string, name: string) =>
    (await asAdmin<{ id: string }>(
      db,
      `insert into public.unit_residents (condominium_id, unit_id, user_id, full_name, email) values ($1, $2, $3, $4, $5) returning id`,
      [c, u, userId, name, `${name.replace(/\s/g, '').toLowerCase()}.${tag}@teste.invalid`],
    )).rows[0]!.id
  const residentA1Row = await resident(condoA, unitA101, users.residentA1, 'Morador A Um')
  const residentA2Row = await resident(condoA, unitA102, users.residentA2, 'Morador A Dois')
  const residentB1Row = await resident(condoB, unitB101, users.residentB1, 'Morador B Um')

  const location = async (c: string) =>
    (await asAdmin<{ id: string }>(db, `insert into public.storage_locations (condominium_id, code, name) values ($1, 'P1', 'Prateleira 1') returning id`, [c])).rows[0]!.id
  const locationA = await location(condoA)
  const locationB = await location(condoB)

  return {
    users, condoA, condoB, buildingA, buildingB, unitA101, unitA102, unitB101,
    residentA1Row, residentA2Row, residentB1Row, locationA, locationB,
  }
}

/** Registra uma encomenda pelo caminho real (RLS) como um funcionário. */
export async function receivePackage(
  db: Db,
  staffId: string,
  p: { condo: string; building: string; unit: string; resident?: string; photo?: string; location?: string },
): Promise<{ id: string; package_number: string }> {
  const { rows } = await asUser<{ id: string; package_number: string }>(
    db,
    staffId,
    `insert into public.packages
       (condominium_id, building_id, unit_id, recipient_resident_id, recipient_name, carrier, photo_path, storage_location_id, status)
     values ($1, $2, $3, $4, 'Destinatário Teste', 'Correios', $5, $6, $7)
     returning id, package_number`,
    [p.condo, p.building, p.unit, p.resident ?? null, p.photo ?? null, p.location ?? null, p.location ? 'STORED' : 'RECEIVED'],
  )
  return rows[0]!
}
