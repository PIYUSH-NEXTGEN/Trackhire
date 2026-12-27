import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TrackHireDatabase } from '@/db/database'
import { createActivityEventRepository } from '@/db/repositories/activityEvents'
import { createApplicationRepository } from '@/db/repositories/applications'
import { createCompanyRepository } from '@/db/repositories/companies'
import { createContactRepository } from '@/db/repositories/contacts'
import { createInterviewRepository } from '@/db/repositories/interviews'
import { createOutreachRepository } from '@/db/repositories/outreach'
import { createPreferencesRepository } from '@/db/repositories/preferences'
import { createResumeVersionRepository } from '@/db/repositories/resumeVersions'
import { createSavedLinkRepository } from '@/db/repositories/savedLinks'
import {
  backupFilename,
  collectBackupData,
  createBackup,
  serializeBackup,
} from '@/services/backup/backupExport'
import {
  BackupImportError,
  applyImport,
  previewImport,
} from '@/services/backup/backupImport'
import {
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  BACKUP_SCHEMA_VERSION,
  parseBackupText,
  type BackupData,
  type BackupFile,
} from '@/services/backup/backupSchema'
import {
  DEFAULT_SEARCH_COUNTS,
  loadSearchCounts,
  saveSearchCounts,
  type SearchCounts,
} from '@/features/landing/searchCounts'
import { isQuotaExceededError, storageErrorMessage } from '@/lib/storageErrors'
import type { Company } from '@/types/domain'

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
  const companies = createCompanyRepository(target)
  const acme = await companies.create({
    name: 'Acme',
    website: 'https://acme.example',
    location: 'Berlin',
  })
  const resumes = createResumeVersionRepository(target)
  const resume = await resumes.create({ name: 'Backend' })
  const applications = createApplicationRepository(target)
  const application = await applications.create({
    companyId: acme.id,
    position: 'Backend Developer',
    applicationDate: '2026-12-20',
    status: 'Applied',
    source: 'LinkedIn',
    employmentType: 'Full-time',
    salary: 60000,
    currency: 'USD',
    resumeVersionId: resume.id,
    notes: '=SUM(A1)',
  })
  const contacts = createContactRepository(target)
  const contact = await contacts.create({
    name: 'Jane Doe',
    companyId: acme.id,
    email: 'jane@example.com',
    designation: 'Recruiter',
  })
  const outreach = createOutreachRepository(target)
  const record = await outreach.create({
    companyId: acme.id,
    contactId: contact.id,
    applicationId: application.id,
    type: 'Cold Email',
    responseStatus: 'Replied',
    sentAt: '2026-12-21',
    subject: 'Quick question',
    respondedAt: '2026-12-22',
    followUpDate: '2026-12-28',
  })
  const interviews = createInterviewRepository(target)
  await interviews.create({
    applicationId: application.id,
    round: 'Round 1',
    type: 'Technical',
    scheduledAt: '2026-12-28T10:00:00.000Z',
    interviewer: 'Jane Doe',
    checklist: [{ id: 't1', label: 'Research company', done: true }],
  })
  await target.followUps.add({
    id: 'legacy-follow-up',
    title: 'Legacy follow-up',
    dueAt: '2026-12-28',
    status: 'pending',
    createdAt: '2026-12-20T10:00:00.000Z',
    updatedAt: '2026-12-20T10:00:00.000Z',
  })
  const savedLinks = createSavedLinkRepository(target)
  await savedLinks.create({ kind: 'jobPortal', url: 'https://jobs.example/view/42' })
  await savedLinks.create({ kind: 'coldDm', url: 'https://chat.example/dm/7', followUpDays: 3 })
  const preferences = createPreferencesRepository(target)
  await preferences.set('theme', 'dark')
  await preferences.set('lastBackupAt', '2026-12-20T09:00:00.000Z')
  return { acme, resume, application, contact, record }
}

function makeBackup(data: Partial<BackupData> = {}): BackupFile {
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: '2026-12-26T10:15:00.000Z',
    appVersion: '0.1.0',
    data: {
      companies: [],
      contacts: [],
      outreach: [],
      interviews: [],
      resumeVersions: [],
      savedLinks: [],
      activityEvents: [],
      preferences: [],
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

const company = (id: string, name: string): Company => ({
  id,
  name,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
})

describe('backup export', () => {
  it('creates a versioned snapshot of every table and home counters', async () => {
    await seed(db)
    saveSearchCounts(sampleCounts)
    const backup = await createBackup(db, () => '2026-12-26T10:15:00.000Z')

    expect(backup.format).toBe('trackhire-backup')
    expect(backup.formatVersion).toBe(1)
    expect(backup.schemaVersion).toBe(1)
    expect(backup.exportedAt).toBe('2026-12-26T10:15:00.000Z')
    expect(backup.appVersion).toBe('0.1.0')
    expect(backup.data.companies).toHaveLength(1)
    expect(backup.data.contacts).toHaveLength(1)
    expect(backup.data.outreach).toHaveLength(1)
    expect(backup.data.interviews).toHaveLength(1)
    expect('followUps' in backup.data).toBe(false)
    expect(backup.data.resumeVersions).toHaveLength(1)
    expect(backup.data.savedLinks).toHaveLength(1)
    expect(backup.data.savedLinks[0].kind).toBe('jobPortal')
    expect(backup.data.activityEvents.length).toBeGreaterThan(0)
    expect(backup.data.preferences).toHaveLength(2)
    expect(backup.data.searchCounts).toEqual(sampleCounts)

    const parsed = parseOk(serializeBackup(backup))
    expect(parsed).toEqual(backup)
  })

  it('uses a predictable UTC file name', () => {
    expect(backupFilename('2026-12-26T10:15:00.000Z')).toBe('trackhire-backup-20261226-101500.json')
    expect(backupFilename('not-a-date')).toBe('trackhire-backup.json')
  })

  it('sorts records by ID for a stable snapshot', async () => {
    const data = await collectBackupData(db)
    expect(data.companies).toEqual([])
    await db.companies.bulkAdd([company('b', 'Beta'), company('a', 'Alpha')])
    const sorted = await collectBackupData(db)
    expect(sorted.companies.map((item) => item.id)).toEqual(['a', 'b'])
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

  it('rejects invalid records and reports the path', () => {
    const badContact = makeBackup({
      contacts: [
        {
          id: 'ct1',
          name: '   ',
          createdAt: '2026-12-20T10:00:00.000Z',
          updatedAt: '2026-12-20T10:00:00.000Z',
        },
      ],
    })
    const contactResult = parseBackupText(JSON.stringify(badContact))
    expect(contactResult).toMatchObject({ ok: false, code: 'INVALID_DATA' })
    if (!contactResult.ok) {
      expect(contactResult.issues?.some((issue) => issue.includes('contacts.0.name'))).toBe(true)
    }

    const missingSentAt = makeBackup({
      companies: [company('c1', 'Acme')],
      outreach: [
        {
          id: 'o1',
          companyId: 'c1',
          type: 'Cold Email',
          responseStatus: 'Sent',
          createdAt: '2026-12-20T10:00:00.000Z',
          updatedAt: '2026-12-20T10:00:00.000Z',
        },
      ],
    })
    const sentResult = parseBackupText(JSON.stringify(missingSentAt))
    expect(sentResult).toMatchObject({ ok: false, code: 'INVALID_DATA' })
    if (!sentResult.ok) {
      expect(sentResult.issues?.some((issue) => issue.includes('sentAt'))).toBe(true)
    }

    const unknownField = { ...makeBackup(), extra: true }
    expect(parseBackupText(JSON.stringify(unknownField))).toMatchObject({
      ok: false,
      code: 'INVALID_DATA',
    })

    const badTheme = makeBackup({ preferences: [{ key: 'theme', value: 'neon' }] })
    expect(parseBackupText(JSON.stringify(badTheme))).toMatchObject({
      ok: false,
      code: 'INVALID_DATA',
    })

    const unknownPreference = makeBackup({ preferences: [{ key: 'custom', value: { a: 1 } }] })
    expect(parseBackupText(JSON.stringify(unknownPreference)).ok).toBe(true)
  })

  it('rejects duplicate IDs and broken references', () => {
    const duplicate = makeBackup({
      companies: [company('c1', 'Acme'), company('c1', 'Beta')],
    })
    const duplicateResult = parseBackupText(JSON.stringify(duplicate))
    expect(duplicateResult).toMatchObject({ ok: false, code: 'INVALID_REFERENCES' })
    if (!duplicateResult.ok) {
      expect(duplicateResult.issues?.some((issue) => issue.includes('duplicate id'))).toBe(true)
    }

    const brokenOutreach = makeBackup({
      companies: [company('c1', 'Acme')],
      outreach: [
        {
          id: 'o1',
          companyId: 'c1',
          contactId: 'missing-contact',
          type: 'Cold Email',
          responseStatus: 'Not Sent',
          createdAt: '2026-12-20T10:00:00.000Z',
          updatedAt: '2026-12-20T10:00:00.000Z',
        },
      ],
    })
    expect(parseBackupText(JSON.stringify(brokenOutreach))).toMatchObject({
      ok: false,
      code: 'INVALID_REFERENCES',
    })

    const duplicateCompanyNames = makeBackup({
      companies: [company('c1', 'Acme'), company('c2', ' acme ')],
    })
    expect(parseBackupText(JSON.stringify(duplicateCompanyNames))).toMatchObject({
      ok: false,
      code: 'INVALID_REFERENCES',
    })
  })

  it('drops the removed goals and followUps tables from older backups', () => {
    const legacy = {
      ...makeBackup(),
      data: {
        ...makeBackup().data,
        goals: [],
        followUps: [
          {
            id: 'f1',
            title: 'Old follow-up',
            dueAt: '2026-12-28',
            status: 'pending',
            createdAt: '2026-12-20T10:00:00.000Z',
            updatedAt: '2026-12-20T10:00:00.000Z',
          },
        ],
      },
    }
    const parsed = parseOk(JSON.stringify(legacy))
    expect('goals' in parsed.data).toBe(false)
    expect('followUps' in parsed.data).toBe(false)
  })

  it('defaults missing home counters to zero and rejects invalid counters', () => {
    const legacyBase = makeBackup()
    const legacyData = { ...legacyBase.data } as Record<string, unknown>
    delete legacyData.searchCounts
    const parsed = parseOk(JSON.stringify({ ...legacyBase, data: legacyData }))
    expect(parsed.data.searchCounts).toEqual(DEFAULT_SEARCH_COUNTS)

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

    const fractional = makeBackup({
      searchCounts: { ...DEFAULT_SEARCH_COUNTS, offers: 1.5 },
    })
    expect(parseBackupText(JSON.stringify(fractional))).toMatchObject({
      ok: false,
      code: 'INVALID_DATA',
    })
  })

  it('allows activity events that point to records no longer present', () => {
    const history = makeBackup({
      activityEvents: [
        {
          id: 'e1',
          entityType: 'application',
          entityId: 'deleted-application',
          eventType: 'application.status_changed',
          description: 'Status changed from Applied to Rejected',
          occurredAt: '2026-12-20T10:00:00.000Z',
          metadata: { from: 'Applied', to: 'Rejected' },
        },
      ],
    })
    expect(parseOk(JSON.stringify(history)).data.activityEvents).toHaveLength(1)
  })
})

describe('round-trip import', () => {
  it('replaces all data and matches the original records and counters exactly', async () => {
    await seed(db)
    saveSearchCounts(sampleCounts)
    const backup = parseOk(serializeBackup(await createBackup(db)))
    const expected = await collectBackupData(db)
    localStorage.clear()

    const result = await applyImport(otherDb, backup, 'replace')
    expect(result.mode).toBe('replace')
    expect(result.inserted.companies).toBe(1)
    expect(result.inserted.savedLinks).toBe(1)
    expect(result.inserted.preferences).toBe(2)
    expect(result.skipped).toBe(0)
    expect(loadSearchCounts()).toEqual(sampleCounts)

    const actual = await collectBackupData(otherDb)
    expect(actual).toEqual(expected)
  })

  it('previews an empty database and a database with the same records', async () => {
    await seed(db)
    const backup = parseOk(serializeBackup(await createBackup(db)))

    const emptyPreview = await previewImport(otherDb, backup)
    expect(emptyPreview.exportedAt).toBe(backup.exportedAt)
    const recordCount = 6 + backup.data.activityEvents.length
    expect(emptyPreview.totalRecords).toBe(recordCount)
    expect(emptyPreview.preferenceCount).toBe(2)
    expect(emptyPreview.skippedRecords).toBe(0)
    expect(emptyPreview.newRecords).toBe(recordCount + 2)
    expect(emptyPreview.mergeBlocked).toBe(false)

    await applyImport(otherDb, backup, 'replace')
    const samePreview = await previewImport(otherDb, backup)
    expect(samePreview.newRecords).toBe(0)
    expect(samePreview.skippedRecords).toBe(recordCount + 2)
    expect(samePreview.existing.companies).toBe(1)
    expect(samePreview.existing.preferences).toBe(2)
    expect(samePreview.mergeBlocked).toBe(false)
  })
})

describe('merge import', () => {
  it('adds new records and skips existing IDs without changing them', async () => {
    await seed(db)
    const backup = parseOk(serializeBackup(await createBackup(db)))
    await applyImport(otherDb, backup, 'replace')

    const extra = parseOk(
      JSON.stringify(
        makeBackup({
          companies: [{ ...company('new-company', 'New Co'), location: 'Paris' }],
          contacts: [
            {
              id: 'new-contact',
              companyId: 'new-company',
              name: 'New Person',
              createdAt: '2026-12-20T10:00:00.000Z',
              updatedAt: '2026-12-20T10:00:00.000Z',
            },
          ],
        }),
      ),
    )
    const merged = await applyImport(otherDb, extra, 'merge')
    expect(merged.inserted.companies).toBe(1)
    expect(merged.inserted.contacts).toBe(1)
    expect(merged.inserted.preferences).toBe(0)
    expect(merged.skipped).toBe(0)

    const afterMerge = await collectBackupData(otherDb)
    expect(afterMerge.companies).toHaveLength(2)
    expect(afterMerge.contacts).toHaveLength(2)

    // Merging the original again skips all existing entries and changes nothing.
    const before = await collectBackupData(otherDb)
    const second = await applyImport(otherDb, backup, 'merge')
    expect(second.inserted.companies).toBe(0)
    expect(second.skipped).toBe(6 + 2 + backup.data.activityEvents.length)
    expect(await collectBackupData(otherDb)).toEqual(before)
  })

  it('keeps cold DM links out of backups and keeps them on replace', async () => {
    await seed(db)
    const backup = parseOk(serializeBackup(await createBackup(db)))
    expect(backup.data.savedLinks.map((link) => link.kind)).toEqual(['jobPortal'])

    const links = createSavedLinkRepository(otherDb)
    await links.create({ kind: 'jobPortal', url: 'https://old.example/job/1' })
    await links.create({ kind: 'coldDm', url: 'https://chat.example/dm/9', followUpDays: 2 })
    await applyImport(otherDb, backup, 'replace')

    const after = await links.list()
    expect(after).toHaveLength(2)
    expect(after.filter((link) => link.kind === 'jobPortal').map((link) => link.url)).toEqual([
      'https://jobs.example/view/42',
    ])
    expect(after.filter((link) => link.kind === 'coldDm').map((link) => link.url)).toEqual([
      'https://chat.example/dm/9',
    ])
  })

  it('rejects a backup that contains a cold DM link', () => {
    const withColdDm = makeBackup({
      savedLinks: [
        {
          id: 'link-1',
          kind: 'coldDm',
          url: 'https://chat.example/dm/1',
          createdAt: '2026-12-20T10:00:00.000Z',
          updatedAt: '2026-12-20T10:00:00.000Z',
        } as never,
      ],
    })
    expect(parseBackupText(JSON.stringify(withColdDm))).toMatchObject({
      ok: false,
      code: 'INVALID_DATA',
    })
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

  it('blocks merge when a company name exists with a different ID', async () => {
    await seed(db)
    const backup = parseOk(serializeBackup(await createBackup(db)))
    const otherCompanies = createCompanyRepository(otherDb)
    await otherCompanies.create({ name: 'acme' })

    const preview = await previewImport(otherDb, backup)
    expect(preview.companyNameConflicts).toEqual(['Acme'])
    expect(preview.mergeBlocked).toBe(true)

    await expect(applyImport(otherDb, backup, 'merge')).rejects.toBeInstanceOf(BackupImportError)
    const companies = await otherDb.companies.toArray()
    expect(companies).toHaveLength(1)
    expect(companies[0].name).toBe('acme')
  })

  it('rolls back replace when a write fails', async () => {
    const original = createCompanyRepository(otherDb)
    const kept = await original.create({ name: 'Original Co' })
    await createApplicationRepository(otherDb).create({
      companyId: kept.id,
      position: 'Kept role',
      applicationDate: '2026-12-01',
      status: 'Applied',
    })

    const backup = makeBackup({
      companies: [company('imported-company', 'Imported Co')],
    })
    const spy = vi.spyOn(otherDb.companies, 'bulkAdd').mockRejectedValueOnce(new Error('Storage full'))
    try {
      await expect(applyImport(otherDb, backup, 'replace')).rejects.toThrow('Storage full')
    } finally {
      spy.mockRestore()
    }

    const afterFailure = await collectBackupData(otherDb)
    expect(afterFailure.companies.map((item) => item.name)).toEqual(['Original Co'])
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
    const events = createActivityEventRepository(db)
    await events.append({
      entityType: 'company',
      entityId: 'c1',
      eventType: 'company.created',
      description: 'created',
      occurredAt: '2026-12-20T10:00:00.000Z', // 6 days before NOW
    })
    expect((await getBackupReminderState(db, NOW)).due).toBe(false)

    await events.append({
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
