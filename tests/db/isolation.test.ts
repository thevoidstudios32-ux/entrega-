/**
 * Isolamento multi-tenant: nenhum usuário acessa dados de condomínio ao qual
 * não pertence — nem para leitura, nem para escrita.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildWorld, receivePackage, type World } from './fixtures'
import { asAdmin, asUser, createPool } from './helpers'

const db = createPool()
let w: World
let pkgA101: { id: string }
let pkgA102: { id: string }
let pkgB: { id: string }

beforeAll(async () => {
  w = await buildWorld(db)
  pkgA101 = await receivePackage(db, w.users.receptionistA, {
    condo: w.condoA, building: w.buildingA, unit: w.unitA101, resident: w.residentA1Row,
    photo: `${w.condoA}/2026/foto-a101.jpg`,
  })
  pkgA102 = await receivePackage(db, w.users.receptionistA, { condo: w.condoA, building: w.buildingA, unit: w.unitA102 })
  pkgB = await receivePackage(db, w.users.receptionistB, { condo: w.condoB, building: w.buildingB, unit: w.unitB101 })
  await asAdmin(db, `insert into storage.objects (bucket_id, name) values ('package-photos', $1)`, [`${w.condoA}/2026/foto-a101.jpg`])
})
afterAll(() => db.end())

const count = async (user: string | null, table: string, where = 'true', params: unknown[] = []) =>
  Number((await asUser<{ n: string }>(db, user, `select count(*) as n from ${table} where ${where}`, params)).rows[0]!.n)

describe('leitura entre condomínios', () => {
  it('portaria de B não enxerga nenhum dado do condomínio A', async () => {
    const r = w.users.receptionistB
    expect(await count(r, 'public.condominiums', 'id = $1', [w.condoA])).toBe(0)
    expect(await count(r, 'public.packages', 'condominium_id = $1', [w.condoA])).toBe(0)
    expect(await count(r, 'public.package_events', 'condominium_id = $1', [w.condoA])).toBe(0)
    expect(await count(r, 'public.units', 'condominium_id = $1', [w.condoA])).toBe(0)
    expect(await count(r, 'public.buildings', 'condominium_id = $1', [w.condoA])).toBe(0)
    expect(await count(r, 'public.unit_residents', 'condominium_id = $1', [w.condoA])).toBe(0)
    expect(await count(r, 'public.storage_locations', 'condominium_id = $1', [w.condoA])).toBe(0)
    expect(await count(r, 'public.memberships', 'condominium_id = $1', [w.condoA])).toBe(0)
    expect(await count(r, 'public.profiles', 'id = $1', [w.users.residentA1])).toBe(0)
  })

  it('portaria de A vê as encomendas de A e somente de A', async () => {
    const ids = (await asUser<{ id: string }>(db, w.users.receptionistA, 'select id from public.packages')).rows.map((r) => r.id)
    expect(ids).toContain(pkgA101.id)
    expect(ids).toContain(pkgA102.id)
    expect(ids).not.toContain(pkgB.id)
  })

  it('morador vê apenas as encomendas da própria unidade', async () => {
    const ids = (await asUser<{ id: string }>(db, w.users.residentA1, 'select id from public.packages')).rows.map((r) => r.id)
    expect(ids).toEqual([pkgA101.id])
    expect(await count(w.users.residentA1, 'public.unit_residents', 'unit_id = $1', [w.unitA102])).toBe(0)
    expect(await count(w.users.residentA1, 'public.storage_locations')).toBe(0)
  })

  it('usuário sem vínculo não vê nada', async () => {
    const o = w.users.outsider
    for (const t of ['condominiums', 'packages', 'units', 'buildings', 'unit_residents', 'memberships', 'package_events', 'notification_logs', 'audit_logs']) {
      expect(await count(o, `public.${t}`)).toBe(0)
    }
  })

  it('papel anon não tem acesso a nenhuma tabela', async () => {
    await expect(asUser(db, null, 'select * from public.packages')).rejects.toThrow(/permission denied/)
    await expect(asUser(db, null, 'select * from public.profiles')).rejects.toThrow(/permission denied/)
    await expect(asUser(db, null, 'select * from public.condominiums')).rejects.toThrow(/permission denied/)
  })

  it('superadmin enxerga os dois condomínios', async () => {
    expect(await count(w.users.superadmin, 'public.condominiums', 'id in ($1, $2)', [w.condoA, w.condoB])).toBe(2)
  })
})

describe('escrita entre condomínios', () => {
  it('portaria de B não registra encomenda no condomínio A', async () => {
    await expect(
      receivePackage(db, w.users.receptionistB, { condo: w.condoA, building: w.buildingA, unit: w.unitA101 }),
    ).rejects.toThrow(/row-level security/)
  })

  it('não é possível vincular unidade de A a uma encomenda de B (FK composta)', async () => {
    await expect(
      receivePackage(db, w.users.receptionistB, { condo: w.condoB, building: w.buildingB, unit: w.unitA101 }),
    ).rejects.toThrow(/foreign key/)
  })

  it('não é possível usar local de armazenamento de outro condomínio', async () => {
    await expect(
      receivePackage(db, w.users.receptionistB, { condo: w.condoB, building: w.buildingB, unit: w.unitB101, location: w.locationA }),
    ).rejects.toThrow(/foreign key/)
  })

  it('morador não registra encomendas', async () => {
    await expect(
      receivePackage(db, w.users.residentA1, { condo: w.condoA, building: w.buildingA, unit: w.unitA101 }),
    ).rejects.toThrow(/row-level security/)
  })

  it('admin de A não altera o condomínio B nem cria vínculos nele', async () => {
    const upd = await asUser(db, w.users.adminA, `update public.condominiums set name = 'Invadido' where id = $1`, [w.condoB])
    expect(upd.rowCount).toBe(0)
    await expect(
      asUser(db, w.users.adminA, `insert into public.memberships (condominium_id, user_id, role) values ($1, $2, 'ADMIN')`, [w.condoB, w.users.adminA]),
    ).rejects.toThrow(/row-level security/)
  })

  it('admin de A não consegue se promover a superadmin', async () => {
    await expect(
      asUser(db, w.users.adminA, `insert into public.platform_admins (user_id) values ($1)`, [w.users.adminA]),
    ).rejects.toThrow(/permission denied/)
  })

  it('admin de A não altera o status comercial do próprio condomínio', async () => {
    await expect(
      asUser(db, w.users.adminA, `update public.condominiums set status = 'SUSPENDED' where id = $1`, [w.condoA]),
    ).rejects.toThrow(/plataforma/)
  })

  it('portaria de B não altera encomenda de A', async () => {
    const upd = await asUser(db, w.users.receptionistB, `update public.packages set notes = 'x' where id = $1`, [pkgA101.id])
    expect(upd.rowCount).toBe(0)
  })

  it('morador não altera encomendas nem cadastros', async () => {
    const upd = await asUser(db, w.users.residentA1, `update public.packages set notes = 'x' where id = $1`, [pkgA101.id])
    expect(upd.rowCount).toBe(0)
    const upd2 = await asUser(db, w.users.residentA1, `update public.unit_residents set full_name = 'Outro' where id = $1`, [w.residentA1Row])
    expect(upd2.rowCount).toBe(0)
  })

  it('usuário só edita o próprio perfil, e apenas colunas permitidas', async () => {
    const own = await asUser(db, w.users.residentA1, `update public.profiles set full_name = 'Novo Nome' where id = $1`, [w.users.residentA1])
    expect(own.rowCount).toBe(1)
    const other = await asUser(db, w.users.residentA1, `update public.profiles set full_name = 'Hack' where id = $1`, [w.users.residentA2])
    expect(other.rowCount).toBe(0)
    await expect(
      asUser(db, w.users.residentA1, `update public.profiles set email = 'x@y.z' where id = $1`, [w.users.residentA1]),
    ).rejects.toThrow(/permission denied/)
  })
})

describe('notificações e auditoria', () => {
  it('morador recebe notificação in-app da própria encomenda; vizinho não', async () => {
    expect(await count(w.users.residentA1, 'public.notification_logs', 'package_id = $1', [pkgA101.id])).toBe(1)
    expect(await count(w.users.residentA2, 'public.notification_logs', 'package_id = $1', [pkgA101.id])).toBe(0)
    expect(await count(w.users.adminB, 'public.notification_logs', 'condominium_id = $1', [w.condoA])).toBe(0)
  })

  it('logs de auditoria só são visíveis para o ADMIN do condomínio', async () => {
    expect(await count(w.users.adminA, 'public.audit_logs', 'condominium_id = $1', [w.condoA])).toBeGreaterThan(0)
    expect(await count(w.users.receptionistA, 'public.audit_logs')).toBe(0)
    expect(await count(w.users.adminB, 'public.audit_logs', 'condominium_id = $1', [w.condoA])).toBe(0)
  })
})

describe('storage privado de fotos', () => {
  const photo = () => `${w.condoA}/2026/foto-a101.jpg`

  it('portaria de B não lê nem envia fotos no espaço de A', async () => {
    expect(await count(w.users.receptionistB, 'storage.objects', 'name = $1', [photo()])).toBe(0)
    await expect(
      asUser(db, w.users.receptionistB, `insert into storage.objects (bucket_id, name) values ('package-photos', $1)`, [`${w.condoA}/2026/x.jpg`]),
    ).rejects.toThrow(/row-level security/)
  })

  it('morador lê a foto da própria encomenda; vizinho não', async () => {
    expect(await count(w.users.residentA1, 'storage.objects', 'name = $1', [photo()])).toBe(1)
    expect(await count(w.users.residentA2, 'storage.objects', 'name = $1', [photo()])).toBe(0)
  })

  it('caminho com pasta inválida é rejeitado', async () => {
    await expect(
      asUser(db, w.users.receptionistA, `insert into storage.objects (bucket_id, name) values ('package-photos', 'nao-e-uuid/x.jpg')`),
    ).rejects.toThrow(/row-level security/)
  })
})
