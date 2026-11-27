import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildWorld, receivePackage, type World } from './fixtures'
import { asAdmin, asUser, createPool } from './helpers'

const db = createPool()
let w: World
beforeAll(async () => {
  w = await buildWorld(db)
})
afterAll(() => db.end())

const events = async (pkg: string) =>
  (await asAdmin<{ event_type: string; from_status: string | null; to_status: string | null; actor_id: string | null }>(
    db,
    `select event_type, from_status, to_status, actor_id from public.package_events where package_id = $1 order by created_at, event_type`,
    [pkg],
  )).rows

describe('registro de encomendas', () => {
  it('numera sequencialmente por condomínio e registra o funcionário pelo servidor', async () => {
    const p1 = await receivePackage(db, w.users.receptionistA, { condo: w.condoA, building: w.buildingA, unit: w.unitA101 })
    const p2 = await receivePackage(db, w.users.receptionistA, { condo: w.condoA, building: w.buildingA, unit: w.unitA101 })
    const pB = await receivePackage(db, w.users.receptionistB, { condo: w.condoB, building: w.buildingB, unit: w.unitB101 })
    expect(Number(p2.package_number)).toBe(Number(p1.package_number) + 1)
    expect(Number(pB.package_number)).toBe(1)
    const { rows } = await asAdmin<{ received_by: string }>(db, 'select received_by from public.packages where id = $1', [p1.id])
    expect(rows[0]!.received_by).toBe(w.users.receptionistA)
  })

  it('ignora received_by forjado pelo cliente', async () => {
    await expect(
      asUser(db, w.users.receptionistA,
        `insert into public.packages (condominium_id, building_id, unit_id, recipient_name, carrier, received_by) values ($1,$2,$3,'Fulano','Correios',$4)`,
        [w.condoA, w.buildingA, w.unitA101, w.users.adminB]),
    ).rejects.toThrow(/permission denied/)
  })

  it('não permite criar encomenda já entregue', async () => {
    await expect(
      asUser(db, w.users.receptionistA,
        `insert into public.packages (condominium_id, building_id, unit_id, recipient_name, carrier, status) values ($1,$2,$3,'Fulano','Correios','DELIVERED')`,
        [w.condoA, w.buildingA, w.unitA101]),
    ).rejects.toThrow(/RECEIVED ou STORED/)
  })

  it('não permite unidade de outro bloco', async () => {
    const { rows } = await asAdmin<{ id: string }>(db, `insert into public.buildings (condominium_id, name) values ($1, 'Bloco 2') returning id`, [w.condoA])
    await expect(
      receivePackage(db, w.users.receptionistA, { condo: w.condoA, building: rows[0]!.id, unit: w.unitA101 }),
    ).rejects.toThrow(/foreign key/)
  })

  it('gera evento CREATED', async () => {
    const p = await receivePackage(db, w.users.receptionistA, { condo: w.condoA, building: w.buildingA, unit: w.unitA101 })
    const ev = await events(p.id)
    expect(ev).toEqual([{ event_type: 'CREATED', from_status: null, to_status: 'RECEIVED', actor_id: w.users.receptionistA }])
  })
})

describe('transições de status', () => {
  it('status não pode ser alterado diretamente pela API', async () => {
    const p = await receivePackage(db, w.users.receptionistA, { condo: w.condoA, building: w.buildingA, unit: w.unitA101 })
    await expect(
      asUser(db, w.users.receptionistA, `update public.packages set status = 'STORED' where id = $1`, [p.id]),
    ).rejects.toThrow(/permission denied/)
  })

  it('RECEIVED -> STORED exige local; registra histórico sem apagar o anterior', async () => {
    const p = await receivePackage(db, w.users.receptionistA, { condo: w.condoA, building: w.buildingA, unit: w.unitA101 })
    await expect(
      asUser(db, w.users.receptionistA, `select public.change_package_status($1, 'STORED')`, [p.id]),
    ).rejects.toThrow(/packages_stored_requires_location/)
    await asUser(db, w.users.receptionistA, `select public.change_package_status($1, 'STORED', $2, 'Prateleira de cima')`, [p.id, w.locationA])
    const ev = await events(p.id)
    expect(ev[0]!.event_type).toBe('CREATED')
    expect(ev.map((e) => e.event_type).sort()).toEqual(['CREATED', 'LOCATION_CHANGED', 'STATUS_CHANGED'])
    expect(ev.find((e) => e.event_type === 'STATUS_CHANGED')).toMatchObject({ from_status: 'RECEIVED', to_status: 'STORED' })
  })

  it('rejeita transições inválidas e estados finais', async () => {
    const p = await receivePackage(db, w.users.receptionistA, { condo: w.condoA, building: w.buildingA, unit: w.unitA101 })
    await asUser(db, w.users.receptionistA, `select public.change_package_status($1, 'RETURNED')`, [p.id])
    await expect(
      asUser(db, w.users.receptionistA, `select public.change_package_status($1, 'STORED', $2)`, [p.id, w.locationA]),
    ).rejects.toThrow(/finalizada/)
    await expect(
      asUser(db, w.users.receptionistA, `update public.packages set notes = 'x' where id = $1`, [p.id]),
    ).rejects.toThrow(/finalizada/)
  })

  it('DELIVERED só via confirm_pickup', async () => {
    const p = await receivePackage(db, w.users.receptionistA, { condo: w.condoA, building: w.buildingA, unit: w.unitA101 })
    await expect(
      asUser(db, w.users.receptionistA, `select public.change_package_status($1, 'DELIVERED')`, [p.id]),
    ).rejects.toThrow(/confirm_pickup/)
  })

  it('funcionário de outro condomínio não muda status', async () => {
    const p = await receivePackage(db, w.users.receptionistA, { condo: w.condoA, building: w.buildingA, unit: w.unitA101 })
    await expect(
      asUser(db, w.users.receptionistB, `select public.change_package_status($1, 'INCIDENT')`, [p.id]),
    ).rejects.toThrow(/não encontrada/)
    await expect(
      asUser(db, w.users.residentA1, `select public.change_package_status($1, 'INCIDENT')`, [p.id]),
    ).rejects.toThrow(/não encontrada/)
  })

  it('histórico é imutável até para o superusuário', async () => {
    const p = await receivePackage(db, w.users.receptionistA, { condo: w.condoA, building: w.buildingA, unit: w.unitA101 })
    await expect(asAdmin(db, `update public.package_events set data = '{}' where package_id = $1`, [p.id])).rejects.toThrow(/imutável/)
    await expect(asAdmin(db, `delete from public.package_events where package_id = $1`, [p.id])).rejects.toThrow(/imutável/)
    await expect(
      asUser(db, w.users.receptionistA, `update public.package_events set data = '{}' where package_id = $1`, [p.id]),
    ).rejects.toThrow(/permission denied/)
  })

  it('equipe pode adicionar NOTE, mas não forjar outros eventos', async () => {
    const p = await receivePackage(db, w.users.receptionistA, { condo: w.condoA, building: w.buildingA, unit: w.unitA101 })
    await asUser(db, w.users.receptionistA,
      `insert into public.package_events (condominium_id, package_id, event_type, actor_id, data) values ($1,$2,'NOTE',$3,'{"text":"Caixa amassada"}')`,
      [w.condoA, p.id, w.users.receptionistA])
    await expect(
      asUser(db, w.users.receptionistA,
        `insert into public.package_events (condominium_id, package_id, event_type, actor_id) values ($1,$2,'DELIVERED',$3)`,
        [w.condoA, p.id, w.users.receptionistA]),
    ).rejects.toThrow(/row-level security/)
  })
})
