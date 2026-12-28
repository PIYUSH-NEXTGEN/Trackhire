import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import Dexie from 'dexie'
import { TrackHireDatabase } from '@/db/database'
import {
  clearLegacyData,
  createLegacyDataExport,
  getLegacyDataCounts,
  LEGACY_EXPORT_FORMAT,
  LEGACY_TABLE_NAMES,
  legacyExportFilename,
  serializeLegacyDataExport,
} from '@/services/legacy/legacyData'

let seq = 0
let db: TrackHireDatabase

beforeEach(() => {
  seq += 1
  db = new TrackHireDatabase(`trackhire-legacy-test-${seq}`)
})

afterEach(async () => {
  await db.delete()
})

describe('legacy data', () => {
  it('reports zero counts for a new database', async () => {
    const counts = await getLegacyDataCounts(db)
    for (const name of LEGACY_TABLE_NAMES) expect(counts[name]).toBe(0)
  })

  it('counts and exports records kept from older schema versions', async () => {
    await db.table('companies').add({ id: 'company-1', name: 'Acme' })
    await db.table('applications').add({ id: 'application-1', position: 'Engineer' })
    await db.table('activityEvents').add({ id: 'event-1', eventType: 'created' })
    await db.table('goals').add({ id: 'goal-1', activityType: 'applied', period: 'day' })

    const counts = await getLegacyDataCounts(db)
    expect(counts.companies).toBe(1)
    expect(counts.applications).toBe(1)
    expect(counts.activityEvents).toBe(1)
    expect(counts.goals).toBe(1)
    expect(counts.contacts).toBe(0)

    const exported = await createLegacyDataExport(db, () => '2026-12-28T10:00:00.000Z')
    expect(exported.format).toBe(LEGACY_EXPORT_FORMAT)
    expect(exported.exportedAt).toBe('2026-12-28T10:00:00.000Z')
    expect(exported.data.companies).toEqual([{ id: 'company-1', name: 'Acme' }])
    expect(exported.data.applications).toEqual([{ id: 'application-1', position: 'Engineer' }])
    expect(exported.data.contacts).toEqual([])
    expect(exported.data.goals).toEqual([{ id: 'goal-1', activityType: 'applied', period: 'day' }])

    const parsed = JSON.parse(serializeLegacyDataExport(exported)) as typeof exported
    expect(parsed.data.activityEvents).toHaveLength(1)
  })

  it('reads all legacy counts inside one read transaction', async () => {
    let inTransaction = false
    let countedOutsideTransaction = false
    const countsByName: Record<string, number> = { companies: 2, applications: 1 }
    const fakeDb = {
      tables: Object.keys(countsByName).map((name) => ({ name })),
      transaction: async (...args: unknown[]) => {
        const scope = args[2] as () => Promise<unknown>
        inTransaction = true
        try {
          return await scope()
        } finally {
          inTransaction = false
        }
      },
      table: (name: string) => ({
        count: async () => {
          if (!inTransaction) countedOutsideTransaction = true
          return countsByName[name] ?? 0
        },
      }),
    } as unknown as TrackHireDatabase

    const counts = await getLegacyDataCounts(fakeDb)

    expect(counts.companies).toBe(2)
    expect(counts.applications).toBe(1)
    expect(counts.goals).toBe(0)
    expect(countedOutsideTransaction).toBe(false)
  })

  it('deletes every legacy table without touching current tables', async () => {
    await db.table('companies').add({ id: 'company-1', name: 'Acme' })
    await db.table('resumeVersions').add({ id: 'resume-1', name: 'Resume' })
    await db.table('goals').add({ id: 'goal-1', activityType: 'applied', period: 'day' })
    await db.savedLinks.add({
      id: 'link-1',
      kind: 'jobPortal',
      url: 'https://jobs.example/1',
      createdAt: '2026-12-20T10:00:00.000Z',
      updatedAt: '2026-12-20T10:00:00.000Z',
    })

    await clearLegacyData(db)

    const counts = await getLegacyDataCounts(db)
    for (const name of LEGACY_TABLE_NAMES) expect(counts[name]).toBe(0)
    expect(await db.savedLinks.count()).toBe(1)
  })

  it('builds a predictable UTC file name', () => {
    expect(legacyExportFilename('2026-12-28T10:15:00.000Z')).toBe(
      'trackhire-legacy-20261228-101500.json',
    )
    expect(legacyExportFilename('not-a-date')).toBe('trackhire-legacy.json')
  })

  it('upgrades an existing version 1 database without losing legacy or current data', async () => {
    seq += 1
    const legacyName = `trackhire-legacy-upgrade-test-${seq}`
    const oldDb = new Dexie(legacyName)
    oldDb.version(1).stores({
      companies: 'id, name, updatedAt',
      applications: 'id, companyId, status, applicationDate, source, updatedAt',
      contacts: 'id, companyId, name',
      outreach: 'id, companyId, contactId, applicationId, type, responseStatus, sentAt',
      interviews: 'id, applicationId, scheduledAt',
      followUps: 'id, status, dueAt, applicationId, outreachId',
      activityEvents: 'id, occurredAt, entityType, entityId, eventType',
      resumeVersions: 'id, name',
      goals: 'id, activityType, period',
      preferences: 'key',
    })
    await oldDb.table('companies').add({ id: 'old-company', name: 'Old Co' })
    await oldDb.table('goals').add({ id: 'old-goal', activityType: 'applied', period: 'day' })
    await oldDb.table('preferences').add({ key: 'theme', value: 'dark' })
    oldDb.close()

    db = new TrackHireDatabase(legacyName)
    const counts = await getLegacyDataCounts(db)
    expect(counts.companies).toBe(1)
    expect(counts.applications).toBe(0)
    expect(counts.goals).toBe(1)

    const tableNames = db.tables.map((table) => table.name)
    expect(tableNames).toContain('companies')
    expect(tableNames).toContain('goals')
    expect(tableNames).toContain('savedLinks')
    expect(await db.preferences.get('theme')).toEqual({ key: 'theme', value: 'dark' })

    const exported = await createLegacyDataExport(db)
    expect(exported.data.companies).toEqual([{ id: 'old-company', name: 'Old Co' }])
    expect(exported.data.goals).toEqual([
      { id: 'old-goal', activityType: 'applied', period: 'day' },
    ])

    await clearLegacyData(db)
    expect((await getLegacyDataCounts(db)).goals).toBe(0)
    expect((await getLegacyDataCounts(db)).companies).toBe(0)
  })
})
