import { afterEach, beforeEach, describe, expect, it } from 'vitest'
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

    const counts = await getLegacyDataCounts(db)
    expect(counts.companies).toBe(1)
    expect(counts.applications).toBe(1)
    expect(counts.activityEvents).toBe(1)
    expect(counts.contacts).toBe(0)

    const exported = await createLegacyDataExport(db, () => '2026-12-28T10:00:00.000Z')
    expect(exported.format).toBe(LEGACY_EXPORT_FORMAT)
    expect(exported.exportedAt).toBe('2026-12-28T10:00:00.000Z')
    expect(exported.data.companies).toEqual([{ id: 'company-1', name: 'Acme' }])
    expect(exported.data.applications).toEqual([{ id: 'application-1', position: 'Engineer' }])
    expect(exported.data.contacts).toEqual([])

    const parsed = JSON.parse(serializeLegacyDataExport(exported)) as typeof exported
    expect(parsed.data.activityEvents).toHaveLength(1)
  })

  it('deletes every legacy table without touching current tables', async () => {
    await db.table('companies').add({ id: 'company-1', name: 'Acme' })
    await db.table('resumeVersions').add({ id: 'resume-1', name: 'Resume' })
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
})
