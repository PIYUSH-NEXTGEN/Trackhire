import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TrackHireDatabase } from '@/db/database'
import { createPreferencesRepository } from '@/db/repositories/preferences'
import { createSavedLinkRepository } from '@/db/repositories/savedLinks'
import {
  backupFilename,
  collectBackupData,
  createBackup,
  serializeBackup,
} from '@/services/backup/backupExport'
import { applyImport, previewImport } from '@/services/backup/backupImport'
import {
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  BACKUP_SCHEMA_VERSION,
  parseBackupText,
  type BackupData,
  type BackupFile,
} from '@/services/backup/backupSchema'
import { buildTextSummary, textSummaryFilename } from '@/services/backup/textSummary'
import {
  DEFAULT_SEARCH_COUNTS,
  loadSearchCounts,
  saveSearchCounts,
  type SearchCounts,
} from '@/features/landing/searchCounts'
import { isQuotaExceededError, storageErrorMessage } from '@/lib/storageErrors'
import type { SavedLink } from '@/types/domain'

let seq = 0
let db: TrackHireDatabase
let otherDb: TrackHireDatabase

const sampleCounts: SearchCounts = {
  applied: 7,
  outreach: 11,
  replied: 4,
  interviews: 2,
  rejected: 3,
  offers: 1,
}

const STAMP = '2026-12-20T10:00:00.000Z'

const jobLink: SavedLink = {
  id: 'link-job',
  kind: 'jobPortal',
  url: 'https://jobs.example/view/42',
  createdAt: STAMP,
  updatedAt: STAMP,
}

const dmLink: SavedLink = {
  id: 'link-dm',
  kind: 'coldDm',
  url: 'https://chat.example/dm/7',
  followUpDays: 3,
  createdAt: STAMP,
  updatedAt: STAMP,
}

beforeEach(() => {
  seq += 1
  localStorage.clear()
  db = new TrackHireDatabase(`trackhire-backup-test-${seq}`)
  otherDb = new TrackHireDatabase(`trackhire-backup-test-${seq}-copy`)
})

afterEach(async () => {
  await db.delete()
  await otherDb.delete()
})

async function seed(target: TrackHireDatabase) {
  const links = createSavedLinkRepository(target)
  await links.create({ kind: 'jobPortal', url: jobLink.url })
  await links.create({ kind: 'coldDm', url: dmLink.url, followUpDays: 3 })
}

function makeBackup(data: Partial<BackupData> = {}): BackupFile {
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: '2026-12-26T10:15:00.000Z',
    appVersion: '0.1.0',
    data: {
      savedLinks: [],
      searchCounts: { ...DEFAULT_SEARCH_COUNTS },
      ...data,
    },
  }
}

function parseOk(text: string): BackupFile {
  const result = parseBackupText(text)
  if (!result.ok) throw new Error(`Expected valid backup, got ${result.code}: ${result.message}`)
  return result.backup
}

describe('backup export', () => {
  it('exports only counters and job portal links by default', async () => {
    await seed(db)
    saveSearchCounts(sampleCounts)
    const backup = await createBackup(db, () => '2026-12-26T10:15:00.000Z')

    expect(backup.format).toBe('trackhire-backup')
    expect(backup.formatVersion).toBe(1)
    expect(backup.schemaVersion).toBe(1)
    expect(backup.exportedAt).toBe('2026-12-26T10:15:00.000Z')
    expect(backup.appVersion).toBe('0.1.0')
    expect(Object.keys(backup.data).sort()).toEqual(['savedLinks', 'searchCounts'])
    expect(backup.data.savedLinks).toHaveLength(1)
    expect(backup.data.savedLinks[0]).toMatchObject({ kind: 'jobPortal', url: jobLink.url })
    expect(backup.data.searchCounts).toEqual(sampleCounts)

    const parsed = parseOk(serializeBackup(backup))
    expect(parsed).toEqual(backup)
  })

  it('includes cold DM links only when asked', async () => {
    await seed(db)
    const withDm = await createBackup(db, undefined, undefined, { includeColdDm: true })
    expect(withDm.data.savedLinks.map((link) => link.kind).sort()).toEqual(['coldDm', 'jobPortal'])
    const dm = withDm.data.savedLinks.find((link) => link.kind === 'coldDm')
    expect(dm?.followUpDays).toBe(3)

    const withoutDm = await collectBackupData(db)
    expect(withoutDm.savedLinks.map((link) => link.kind)).toEqual(['jobPortal'])
  })

  it('uses a predictable UTC file name', () => {
    expect(backupFilename('2026-12-26T10:15:00.000Z')).toBe('trackhire-backup-20261226-101500.json')
    expect(backupFilename('not-a-date')).toBe('trackhire-backup.json')
  })

  it('sorts links by ID for a stable snapshot', async () => {
    await db.savedLinks.bulkAdd([
      { ...jobLink, id: 'b', url: 'https://b.example/1' },
      { ...jobLink, id: 'a', url: 'https://a.example/1' },
    ])
    const sorted = await collectBackupData(db)
    expect(sorted.savedLinks.map((item) => item.id)).toEqual(['a', 'b'])
  })
})

describe('backup validation', () => {
  it('rejects invalid JSON and non-TrackHire files', () => {
    expect(parseBackupText('{not json')).toMatchObject({ ok: false, code: 'INVALID_JSON' })
    expect(parseBackupText('[]')).toMatchObject({ ok: false, code: 'NOT_A_BACKUP' })
    expect(parseBackupText('{"format":"other"}')).toMatchObject({ ok: false, code: 'NOT_A_BACKUP' })
  })

  it('checks size before parsing', () => {
    const result = parseBackupText(JSON.stringify(makeBackup()), { maxBytes: 10 })
    expect(result).toMatchObject({ ok: false, code: 'TOO_LARGE' })
  })

  it('rejects newer format and schema versions with clear codes', () => {
    const base = makeBackup()
    expect(parseBackupText(JSON.stringify({ ...base, formatVersion: 2 }))).toMatchObject({
      ok: false,
      code: 'UNSUPPORTED_VERSION',
    })
    expect(parseBackupText(JSON.stringify({ ...base, formatVersion: 0 }))).toMatchObject({
      ok: false,
      code: 'UNSUPPORTED_VERSION',
    })
    expect(parseBackupText(JSON.stringify({ ...base, schemaVersion: 2 }))).toMatchObject({
      ok: false,
      code: 'NEWER_SCHEMA',
    })
    expect(parseBackupText(JSON.stringify({ ...base, schemaVersion: 0 }))).toMatchObject({
      ok: false,
      code: 'UNSUPPORTED_VERSION',
    })
  })

  it('rejects invalid links and counters and reports the path', () => {
    const badUrl = makeBackup({ savedLinks: [{ ...jobLink, url: 'not a url' }] })
    const urlResult = parseBackupText(JSON.stringify(badUrl))
    expect(urlResult).toMatchObject({ ok: false, code: 'INVALID_DATA' })
    if (!urlResult.ok) {
      expect(urlResult.issues?.some((issue) => issue.includes('savedLinks.0.url'))).toBe(true)
    }

    const badDays = makeBackup({ savedLinks: [{ ...jobLink, followUpDays: 2 }] })
    const badDaysResult = parseBackupText(JSON.stringify(badDays))
    expect(badDaysResult).toMatchObject({ ok: false, code: 'INVALID_DATA' })
    if (!badDaysResult.ok) {
      expect(badDaysResult.issues?.some((issue) => issue.includes('followUpDays'))).toBe(true)
    }

    const unknownField = { ...makeBackup(), extra: true }
    expect(parseBackupText(JSON.stringify(unknownField))).toMatchObject({
      ok: false,
      code: 'INVALID_DATA',
    })

    const negative = makeBackup({
      searchCounts: { ...DEFAULT_SEARCH_COUNTS, applied: -1 },
    })
    const negativeResult = parseBackupText(JSON.stringify(negative))
    expect(negativeResult).toMatchObject({ ok: false, code: 'INVALID_DATA' })
    if (!negativeResult.ok) {
      expect(negativeResult.issues?.some((issue) => issue.includes('searchCounts.applied'))).toBe(
        true,
      )
    }
  })

  it('rejects duplicate IDs and duplicate links', () => {
    const duplicate = makeBackup({
      savedLinks: [jobLink, { ...jobLink, url: 'https://other.example/1' }],
    })
    const duplicateResult = parseBackupText(JSON.stringify(duplicate))
    expect(duplicateResult).toMatchObject({ ok: false, code: 'INVALID_REFERENCES' })
    if (!duplicateResult.ok) {
      expect(duplicateResult.issues?.some((issue) => issue.includes('duplicate id'))).toBe(true)
    }

    const duplicateUrl = makeBackup({ savedLinks: [jobLink, { ...jobLink, id: 'second' }] })
    expect(parseBackupText(JSON.stringify(duplicateUrl))).toMatchObject({
      ok: false,
      code: 'INVALID_REFERENCES',
    })
  })

  it('drops old tables from legacy backups and defaults missing counters', () => {
    const legacyData: Record<string, unknown> = {
      savedLinks: [jobLink],
      goals: [],
      applications: [],
      followUps: [],
      companies: [],
      contacts: [],
      outreach: [],
      interviews: [],
      resumeVersions: [],
      activityEvents: [],
      preferences: [],
    }
    const parsed = parseOk(JSON.stringify({ ...makeBackup(), data: legacyData }))
    expect(Object.keys(parsed.data).sort()).toEqual(['savedLinks', 'searchCounts'])
    expect(parsed.data.savedLinks).toEqual([jobLink])
    expect(parsed.data.searchCounts).toEqual(DEFAULT_SEARCH_COUNTS)
  })
})

describe('round-trip import', () => {
  it('replaces links and counters and matches the backup exactly', async () => {
    await seed(db)
    saveSearchCounts(sampleCounts)
    const backup = parseOk(
      serializeBackup(await createBackup(db, undefined, undefined, { includeColdDm: true })),
    )
    const expected = await collectBackupData(db, undefined, { includeColdDm: true })
    localStorage.clear()

    const result = await applyImport(otherDb, backup, 'replace')
    expect(result.mode).toBe('replace')
    expect(result.inserted.savedLinks).toBe(2)
    expect(result.skipped).toBe(0)
    expect(loadSearchCounts()).toEqual(sampleCounts)

    const actual = await collectBackupData(otherDb, undefined, { includeColdDm: true })
    expect(actual).toEqual(expected)
  })

  it('previews an empty database and a database with the same links', async () => {
    await seed(db)
    const backup = parseOk(serializeBackup(await createBackup(db)))

    const emptyPreview = await previewImport(otherDb, backup)
    expect(emptyPreview.exportedAt).toBe(backup.exportedAt)
    expect(emptyPreview.totalRecords).toBe(1)
    expect(emptyPreview.skippedRecords).toBe(0)
    expect(emptyPreview.newRecords).toBe(1)

    await applyImport(otherDb, backup, 'replace')
    const samePreview = await previewImport(otherDb, backup)
    expect(samePreview.newRecords).toBe(0)
    expect(samePreview.skippedRecords).toBe(1)
    expect(samePreview.existing.savedLinks).toBe(1)
  })

  it('reads saved link IDs and URLs inside one read transaction for the preview', async () => {
    let transactionActive = false
    let linksReadInTransaction = false
    const fakeDb = {
      transaction: async (
        _mode: unknown,
        _tables: unknown,
        scope: () => Promise<unknown>,
      ) => {
        transactionActive = true
        try {
          return await scope()
        } finally {
          transactionActive = false
        }
      },
      savedLinks: {
        toCollection: () => ({ primaryKeys: async () => [] }),
        toArray: async () => {
          linksReadInTransaction = transactionActive
          return []
        },
      },
    } as unknown as TrackHireDatabase

    const backup = parseOk(JSON.stringify(makeBackup({ savedLinks: [jobLink] })))
    const preview = await previewImport(fakeDb, backup)

    expect(linksReadInTransaction).toBe(true)
    expect(preview.newRecords).toBe(1)
  })

  it('rejects an invalid backup object passed directly to applyImport', async () => {
    await createSavedLinkRepository(otherDb).create({
      kind: 'jobPortal',
      url: 'https://keep.example/job/1',
    })
    const invalid = makeBackup({
      savedLinks: [{ ...jobLink, url: 'not a url' }],
    })

    await expect(previewImport(otherDb, invalid)).rejects.toThrow(/not valid/i)
    await expect(applyImport(otherDb, invalid, 'merge')).rejects.toThrow(/not valid/i)

    const after = await collectBackupData(otherDb)
    expect(after.savedLinks.map((item) => item.url)).toEqual(['https://keep.example/job/1'])
  })
})

describe('merge import', () => {
  it('adds new links and skips existing IDs without changing them', async () => {
    await seed(db)
    const backup = parseOk(serializeBackup(await createBackup(db)))
    await applyImport(otherDb, backup, 'replace')

    const extra = parseOk(
      JSON.stringify(
        makeBackup({
          savedLinks: [{ ...jobLink, id: 'new-link', url: 'https://new.example/job/1' }],
        }),
      ),
    )
    const merged = await applyImport(otherDb, extra, 'merge')
    expect(merged.inserted.savedLinks).toBe(1)
    expect(merged.skipped).toBe(0)

    const afterMerge = await collectBackupData(otherDb)
    expect(afterMerge.savedLinks).toHaveLength(2)

    const before = await collectBackupData(otherDb)
    const second = await applyImport(otherDb, backup, 'merge')
    expect(second.inserted.savedLinks).toBe(0)
    expect(second.skipped).toBe(1)
    expect(await collectBackupData(otherDb)).toEqual(before)
  })

  it('replace clears existing links that are not in the backup', async () => {
    const links = createSavedLinkRepository(otherDb)
    await links.create({ kind: 'jobPortal', url: 'https://old.example/job/1' })
    await links.create({ kind: 'coldDm', url: 'https://chat.example/dm/9', followUpDays: 2 })

    const backup = parseOk(JSON.stringify(makeBackup({ savedLinks: [jobLink] })))
    await applyImport(otherDb, backup, 'replace')

    const after = await links.list()
    expect(after.map((link) => link.url)).toEqual([jobLink.url])
  })

  it('skips a link during merge when the same kind and URL already exists under another ID', async () => {
    const links = createSavedLinkRepository(otherDb)
    await links.create({ kind: 'jobPortal', url: jobLink.url })

    const incoming = parseOk(
      JSON.stringify(makeBackup({ savedLinks: [{ ...jobLink, id: 'different-id' }] })),
    )
    const preview = await previewImport(otherDb, incoming)
    expect(preview.existing.savedLinks).toBe(1)
    expect(preview.newRecords).toBe(0)

    const merged = await applyImport(otherDb, incoming, 'merge')
    expect(merged.inserted.savedLinks).toBe(0)
    expect(merged.skipped).toBe(1)
    expect(await links.list('jobPortal')).toHaveLength(1)
  })

  it('merges cold DM links and preserves their follow-up fields', async () => {
    const incoming = parseOk(
      JSON.stringify(makeBackup({ savedLinks: [{ ...dmLink, followUpDone: true }] })),
    )
    const merged = await applyImport(otherDb, incoming, 'merge')
    expect(merged.inserted.savedLinks).toBe(1)
    const links = await createSavedLinkRepository(otherDb).list('coldDm')
    expect(links).toHaveLength(1)
    expect(links[0]).toMatchObject({
      id: dmLink.id,
      url: dmLink.url,
      followUpDays: 3,
      followUpDone: true,
    })
  })

  it('merge keeps existing links when adding new records fails', async () => {
    const links = createSavedLinkRepository(otherDb)
    await links.create({ kind: 'jobPortal', url: 'https://keep.example/job/1' })
    const incoming = parseOk(
      JSON.stringify(makeBackup({ savedLinks: [{ ...jobLink, id: 'new-link' }] })),
    )
    const spy = vi
      .spyOn(otherDb.savedLinks, 'bulkAdd')
      .mockRejectedValueOnce(new Error('Storage full'))
    try {
      await expect(applyImport(otherDb, incoming, 'merge')).rejects.toThrow(/Storage full/)
    } finally {
      spy.mockRestore()
    }

    const after = await collectBackupData(otherDb)
    expect(after.savedLinks.map((item) => item.url)).toEqual(['https://keep.example/job/1'])
  })

  it('replace with an empty backup clears saved links', async () => {
    await seed(otherDb)
    const empty = parseOk(JSON.stringify(makeBackup({ searchCounts: sampleCounts })))
    await applyImport(otherDb, empty, 'replace')

    expect((await collectBackupData(otherDb)).savedLinks).toEqual([])
    expect(loadSearchCounts()).toEqual(sampleCounts)
  })

  it('rejects a backup with duplicate IDs before changing data', async () => {
    await createSavedLinkRepository(otherDb).create({
      kind: 'jobPortal',
      url: 'https://keep.example/job/1',
    })
    const duplicate = makeBackup({
      savedLinks: [jobLink, { ...jobLink, url: 'https://other.example/1' }],
    })
    await expect(applyImport(otherDb, duplicate, 'replace')).rejects.toThrow(/duplicate/i)

    const after = await collectBackupData(otherDb)
    expect(after.savedLinks.map((item) => item.url)).toEqual(['https://keep.example/job/1'])
  })

  it('fills empty home counters from a merge and keeps existing counters', async () => {
    const incomingCounts: SearchCounts = { ...DEFAULT_SEARCH_COUNTS, applied: 9, offers: 2 }
    const incoming = parseOk(JSON.stringify(makeBackup({ searchCounts: incomingCounts })))
    const existingCounts: SearchCounts = { ...DEFAULT_SEARCH_COUNTS, applied: 4 }
    saveSearchCounts(existingCounts)

    await applyImport(otherDb, incoming, 'merge')
    expect(loadSearchCounts()).toEqual(existingCounts)

    localStorage.clear()
    await applyImport(otherDb, incoming, 'merge')
    expect(loadSearchCounts()).toEqual(incomingCounts)
  })

  it('reports a clear error when links import but home counters cannot be saved', async () => {
    const backup = parseOk(JSON.stringify(makeBackup({ savedLinks: [jobLink], searchCounts: sampleCounts })))
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw Object.assign(new Error('blocked'), { name: 'QuotaExceededError' })
    })
    try {
      await expect(applyImport(otherDb, backup, 'replace')).rejects.toThrow(
        /links were restored, but home counters could not be saved/i,
      )
    } finally {
      spy.mockRestore()
    }

    const after = await collectBackupData(otherDb)
    expect(after.savedLinks.map((item) => item.url)).toEqual([jobLink.url])
  })

  it('rolls back replace when a write fails and says why', async () => {
    await createSavedLinkRepository(otherDb).create({
      kind: 'jobPortal',
      url: 'https://keep.example/job/1',
    })

    const backup = parseOk(JSON.stringify(makeBackup({ savedLinks: [jobLink] })))
    const spy = vi
      .spyOn(otherDb.savedLinks, 'bulkAdd')
      .mockRejectedValueOnce(new Error('Storage full'))
    try {
      await expect(applyImport(otherDb, backup, 'replace')).rejects.toThrow(
        /Storage full/,
      )
    } finally {
      spy.mockRestore()
    }

    const afterFailure = await collectBackupData(otherDb)
    expect(afterFailure.savedLinks.map((item) => item.url)).toEqual(['https://keep.example/job/1'])
  })
})

describe('plain text export', () => {
  it('writes counters and links in plain language and hides DM links when not included', () => {
    const text = buildTextSummary({
      savedLinks: [jobLink],
      searchCounts: sampleCounts,
      exportedAt: '2026-12-26T10:15:00.000Z',
    })
    expect(text).toContain('TrackHire export')
    expect(text).toContain('Jobs applied: 7')
    expect(text).toContain('Offers: 1')
    expect(text).toContain(jobLink.url)
    expect(text).not.toContain('Cold DM links')

    const withDm = buildTextSummary({
      savedLinks: [jobLink, dmLink],
      searchCounts: sampleCounts,
      exportedAt: '2026-12-26T10:15:00.000Z',
    })
    expect(withDm).toContain('Cold DM links')
    expect(withDm).toContain(dmLink.url)
    expect(withDm).toContain('Follow up after: 3 days')
    expect(textSummaryFilename('2026-12-26')).toBe('trackhire-summary-2026-12-26.txt')
  })
})

describe('storage error messages', () => {
  it('recognizes quota errors and keeps other messages', () => {
    const quota = Object.assign(new Error('quota'), { name: 'QuotaExceededError' })
    expect(isQuotaExceededError(quota)).toBe(true)
    expect(isQuotaExceededError({ inner: { name: 'QuotaExceededError' } })).toBe(true)
    expect(isQuotaExceededError(new Error('other'))).toBe(false)
    expect(storageErrorMessage(quota, 'fallback')).toMatch(/storage is full/i)
    expect(storageErrorMessage(new Error('other'), 'fallback')).toBe('fallback')
  })
})

describe('backup reminder', () => {
  const NOW = new Date('2026-12-26T10:00:00.000Z')

  it('uses the oldest saved link when there are no activity events', async () => {
    const { getBackupReminderState } = await import('@/services/backup/backupReminder')
    await db.savedLinks.add({
      ...jobLink,
      createdAt: '2026-12-01T10:00:00.000Z', // 25 days before NOW
      updatedAt: '2026-12-01T10:00:00.000Z',
    })
    expect(await getBackupReminderState(db, NOW)).toEqual({
      lastBackupAt: null,
      due: true,
      reason: 'never',
    })

    await db.savedLinks.clear()
    await db.savedLinks.add({
      ...jobLink,
      createdAt: '2026-12-20T10:00:00.000Z', // 6 days before NOW
      updatedAt: '2026-12-20T10:00:00.000Z',
    })
    expect((await getBackupReminderState(db, NOW)).due).toBe(false)
  })

  it('is not due for a new workspace with no activity', async () => {
    const { getBackupReminderState } = await import('@/services/backup/backupReminder')
    expect(await getBackupReminderState(db, NOW)).toEqual({
      lastBackupAt: null,
      due: false,
      reason: null,
    })
  })

  it('uses the oldest activity event when no backup was ever exported', async () => {
    const { getBackupReminderState } = await import('@/services/backup/backupReminder')
    await db.activityEvents.add({
      id: 'e1',
      entityType: 'company',
      entityId: 'c1',
      eventType: 'company.created',
      description: 'created',
      occurredAt: '2026-12-20T10:00:00.000Z', // 6 days before NOW
    })
    expect((await getBackupReminderState(db, NOW)).due).toBe(false)

    await db.activityEvents.add({
      id: 'e2',
      entityType: 'company',
      entityId: 'c2',
      eventType: 'company.created',
      description: 'created',
      occurredAt: '2026-12-01T10:00:00.000Z', // 25 days before NOW
    })
    expect(await getBackupReminderState(db, NOW)).toEqual({
      lastBackupAt: null,
      due: true,
      reason: 'never',
    })
  })

  it('uses the oldest date across saved links and activity events', async () => {
    const { getBackupReminderState } = await import('@/services/backup/backupReminder')
    await db.savedLinks.add({
      ...jobLink,
      createdAt: '2026-12-01T10:00:00.000Z', // 25 days before NOW
      updatedAt: '2026-12-01T10:00:00.000Z',
    })
    await db.activityEvents.add({
      id: 'recent',
      entityType: 'company',
      entityId: 'c1',
      eventType: 'company.created',
      description: 'created',
      occurredAt: '2026-12-24T10:00:00.000Z', // 2 days before NOW
    })

    expect(await getBackupReminderState(db, NOW)).toEqual({
      lastBackupAt: null,
      due: true,
      reason: 'never',
    })
  })

  it('triggers only after more than 14 full days without activity', async () => {
    const { getBackupReminderState } = await import('@/services/backup/backupReminder')
    const exactBoundary = new Date(NOW.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString()
    await db.savedLinks.add({
      ...jobLink,
      createdAt: exactBoundary,
      updatedAt: exactBoundary,
    })
    expect((await getBackupReminderState(db, NOW)).due).toBe(false)

    const justOver = new Date(NOW.getTime() - 14 * 24 * 60 * 60 * 1000 - 1).toISOString()
    await db.savedLinks.clear()
    await db.savedLinks.add({
      ...jobLink,
      createdAt: justOver,
      updatedAt: justOver,
    })
    expect((await getBackupReminderState(db, NOW)).due).toBe(true)
  })

  it('ignores invalid oldest dates and stays not due when no valid date exists', async () => {
    const { getBackupReminderState } = await import('@/services/backup/backupReminder')
    await db.savedLinks.add({
      ...jobLink,
      createdAt: 'not-a-date',
      updatedAt: 'not-a-date',
    })
    expect(await getBackupReminderState(db, NOW)).toEqual({
      lastBackupAt: null,
      due: false,
      reason: null,
    })
  })

  it('skips an invalid oldest saved link and uses the next valid date', async () => {
    const { getBackupReminderState } = await import('@/services/backup/backupReminder')
    await db.savedLinks.bulkAdd([
      {
        ...jobLink,
        id: 'invalid-oldest',
        createdAt: '0000-not-a-date',
        updatedAt: '0000-not-a-date',
      },
      {
        ...jobLink,
        id: 'valid-older',
        url: 'https://jobs.example/older',
        createdAt: '2026-12-01T10:00:00.000Z',
        updatedAt: '2026-12-01T10:00:00.000Z',
      },
    ])

    expect(await getBackupReminderState(db, NOW)).toEqual({
      lastBackupAt: null,
      due: true,
      reason: 'never',
    })
  })

  it('uses lastBackupAt when present and ignores invalid values', async () => {
    const { getBackupReminderState } = await import('@/services/backup/backupReminder')
    const preferences = createPreferencesRepository(db)
    await preferences.set('lastBackupAt', '2026-12-10T10:00:00.000Z') // 16 days before NOW
    expect(await getBackupReminderState(db, NOW)).toEqual({
      lastBackupAt: '2026-12-10T10:00:00.000Z',
      due: true,
      reason: 'old',
    })

    await preferences.set('lastBackupAt', '2026-12-15T10:00:00.000Z') // 11 days before NOW
    expect(await getBackupReminderState(db, NOW)).toEqual({
      lastBackupAt: '2026-12-15T10:00:00.000Z',
      due: false,
      reason: null,
    })

    await preferences.set('lastBackupAt', 'not-a-date')
    expect(await getBackupReminderState(db, NOW)).toEqual({
      lastBackupAt: null,
      due: false,
      reason: null,
    })
  })
})
