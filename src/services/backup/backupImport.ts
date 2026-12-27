import { db as defaultDb, type TrackHireDatabase } from '@/db/database'
import {
  loadSearchCounts,
  saveSearchCounts,
  type SearchCounts,
} from '@/features/landing/searchCounts'
import type {
  ActivityEvent,
  Company,
  Contact,
  FollowUp,
  Interview,
  Outreach,
  Preference,
  ResumeVersion,
  SavedLink,
} from '@/types/domain'
import {
  BACKUP_DATA_KEYS,
  validateBackupIntegrity,
  type BackupData,
  type BackupDataKey,
  type BackupFile,
} from '@/services/backup/backupSchema'

export type ImportMode = 'merge' | 'replace'

export class BackupImportError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BackupImportError'
  }
}

function emptyCounts(): Record<BackupDataKey, number> {
  return Object.fromEntries(BACKUP_DATA_KEYS.map((key) => [key, 0])) as Record<
    BackupDataKey,
    number
  >
}

function keysOfTable(data: BackupData, key: BackupDataKey): string[] {
  if (key === 'preferences') return data.preferences.map((preference) => preference.key)
  return data[key].map((record) => record.id)
}

function sortedKeys(keys: unknown[]): Set<string> {
  return new Set(keys.map((key) => String(key)))
}

const TABLE_LABELS: Record<BackupDataKey, string> = {
  companies: 'company',
  contacts: 'contact',
  outreach: 'outreach record',
  interviews: 'interview',
  followUps: 'follow-up',
  resumeVersions: 'resume version',
  savedLinks: 'job portal link',
  activityEvents: 'activity event',
  preferences: 'preference',
}

/**
 * Reads the primary keys currently in the database, per table, in one read transaction.
 */
export async function readExistingKeys(
  db: TrackHireDatabase = defaultDb,
): Promise<Record<BackupDataKey, Set<string>>> {
  return db.transaction(
    'r',
    [
      db.companies,
      db.contacts,
      db.outreach,
      db.interviews,
      db.followUps,
      db.resumeVersions,
      db.savedLinks,
      db.activityEvents,
      db.preferences,
    ],
    async () => {
      const [
        companies,
        contacts,
        outreach,
        interviews,
        followUps,
        resumeVersions,
        savedLinks,
        activityEvents,
        preferences,
      ] = await Promise.all([
        db.companies.toCollection().primaryKeys(),
        db.contacts.toCollection().primaryKeys(),
        db.outreach.toCollection().primaryKeys(),
        db.interviews.toCollection().primaryKeys(),
        db.followUps.toCollection().primaryKeys(),
        db.resumeVersions.toCollection().primaryKeys(),
        db.savedLinks.toCollection().primaryKeys(),
        db.activityEvents.toCollection().primaryKeys(),
        db.preferences.toCollection().primaryKeys(),
      ])
      return {
        companies: sortedKeys(companies),
        contacts: sortedKeys(contacts),
        outreach: sortedKeys(outreach),
        interviews: sortedKeys(interviews),
        followUps: sortedKeys(followUps),
        resumeVersions: sortedKeys(resumeVersions),
        savedLinks: sortedKeys(savedLinks),
        activityEvents: sortedKeys(activityEvents),
        preferences: sortedKeys(preferences),
      }
    },
  )
}

export interface BackupPreview {
  exportedAt: string
  appVersion: string
  /** Number of records in each table of the backup. */
  counts: Record<BackupDataKey, number>
  /** Entity records only (everything except preferences). */
  totalRecords: number
  preferenceCount: number
  /** Incoming records whose ID (or preference key) already exists in this browser. */
  existing: Record<BackupDataKey, number>
  /** Incoming records that do not exist in this browser yet. */
  newRecords: number
  /** Incoming records that merge will skip because their ID already exists. */
  skippedRecords: number
  /** Company names in the backup that exist in this browser with a different ID. */
  companyNameConflicts: string[]
  /** True when merge cannot run safely because of company name conflicts. */
  mergeBlocked: boolean
}

export async function previewImport(
  db: TrackHireDatabase = defaultDb,
  backup: BackupFile,
): Promise<BackupPreview> {
  const data = backup.data
  const existingKeys = await readExistingKeys(db)
  const counts = emptyCounts()
  const existing = emptyCounts()

  for (const key of BACKUP_DATA_KEYS) {
    const keys = keysOfTable(data, key)
    counts[key] = keys.length
    existing[key] = keys.filter((value) => existingKeys[key].has(value)).length
  }

  const totalExisting = BACKUP_DATA_KEYS.reduce((sum, key) => sum + existing[key], 0)
  const totalItems = BACKUP_DATA_KEYS.reduce((sum, key) => sum + counts[key], 0)

  const dbCompanies = await db.companies.toArray()
  const dbCompanyIdsByName = new Map(
    dbCompanies.map((company) => [company.name.trim().toLowerCase(), company.id]),
  )
  const companyNameConflicts = data.companies
    .filter((company) => {
      const existingId = dbCompanyIdsByName.get(company.name.trim().toLowerCase())
      return existingId !== undefined && existingId !== company.id
    })
    .map((company) => company.name)

  return {
    exportedAt: backup.exportedAt,
    appVersion: backup.appVersion,
    counts,
    totalRecords: totalItems - counts.preferences,
    preferenceCount: counts.preferences,
    existing,
    newRecords: totalItems - totalExisting,
    skippedRecords: totalExisting,
    companyNameConflicts,
    mergeBlocked: companyNameConflicts.length > 0,
  }
}

export interface ImportResult {
  mode: ImportMode
  /** Number of records added or replaced, per table. */
  inserted: Record<BackupDataKey, number>
  /** Number of incoming records skipped because their ID already existed (merge only). */
  skipped: number
}

async function replaceAll(
  db: TrackHireDatabase,
  data: BackupData,
): Promise<ImportResult> {
  await Promise.all([
    db.companies.clear(),
    db.contacts.clear(),
    db.outreach.clear(),
    db.interviews.clear(),
    db.followUps.clear(),
    db.resumeVersions.clear(),
    // Cold DM links are not in backups, so replace keeps them on this device.
    db.savedLinks.where('kind').equals('jobPortal').delete(),
    db.activityEvents.clear(),
    db.preferences.clear(),
  ])
  await Promise.all([
    data.companies.length > 0 ? db.companies.bulkAdd(data.companies) : undefined,
    data.contacts.length > 0 ? db.contacts.bulkAdd(data.contacts) : undefined,
    data.outreach.length > 0 ? db.outreach.bulkAdd(data.outreach) : undefined,
    data.interviews.length > 0 ? db.interviews.bulkAdd(data.interviews) : undefined,
    data.followUps.length > 0 ? db.followUps.bulkAdd(data.followUps) : undefined,
    data.resumeVersions.length > 0 ? db.resumeVersions.bulkAdd(data.resumeVersions) : undefined,
    data.savedLinks.length > 0 ? db.savedLinks.bulkAdd(data.savedLinks) : undefined,
    data.activityEvents.length > 0 ? db.activityEvents.bulkAdd(data.activityEvents) : undefined,
    data.preferences.length > 0 ? db.preferences.bulkAdd(data.preferences) : undefined,
  ])
  return { mode: 'replace', inserted: emptyCountsWithCounts(data), skipped: 0 }
}

function emptyCountsWithCounts(data: BackupData): Record<BackupDataKey, number> {
  const inserted = emptyCounts()
  for (const key of BACKUP_DATA_KEYS) inserted[key] = keysOfTable(data, key).length
  return inserted
}

function mergeTable<T, K extends string>(
  table: {
    toCollection(): { primaryKeys(): Promise<unknown[]> }
    bulkAdd(items: T[]): Promise<unknown>
  },
  records: T[],
  keyOf: (record: T) => K,
): Promise<{ added: number; skipped: number }> {
  return table.toCollection().primaryKeys().then(async (existingKeys) => {
    const existing = sortedKeys(existingKeys)
    const toAdd = records.filter((record) => !existing.has(keyOf(record)))
    if (toAdd.length > 0) await table.bulkAdd(toAdd)
    return { added: toAdd.length, skipped: records.length - toAdd.length }
  })
}

async function mergeAll(db: TrackHireDatabase, data: BackupData): Promise<ImportResult> {
  const dbCompanies = await db.companies.toArray()
  const dbCompanyIdsByName = new Map(
    dbCompanies.map((company) => [company.name.trim().toLowerCase(), company.id]),
  )
  const conflicts = data.companies.filter((company) => {
    const existingId = dbCompanyIdsByName.get(company.name.trim().toLowerCase())
    return existingId !== undefined && existingId !== company.id
  })
  if (conflicts.length > 0) {
    const names = conflicts
      .slice(0, 3)
      .map((company) => `"${company.name}"`)
      .join(', ')
    const more = conflicts.length > 3 ? ` and ${conflicts.length - 3} more` : ''
    throw new BackupImportError(
      `Cannot merge: the company ${names}${more} already exists with a different ID. Use "Replace all data" instead, or edit the backup.`,
    )
  }

  const results = await Promise.all([
    mergeTable<Company, string>(db.companies, data.companies, (r) => r.id),
    mergeTable<Contact, string>(db.contacts, data.contacts, (r) => r.id),
    mergeTable<Outreach, string>(db.outreach, data.outreach, (r) => r.id),
    mergeTable<Interview, string>(db.interviews, data.interviews, (r) => r.id),
    mergeTable<FollowUp, string>(db.followUps, data.followUps, (r) => r.id),
    mergeTable<ResumeVersion, string>(db.resumeVersions, data.resumeVersions, (r) => r.id),
    mergeTable<SavedLink, string>(db.savedLinks, data.savedLinks, (r) => r.id),
    mergeTable<ActivityEvent, string>(db.activityEvents, data.activityEvents, (r) => r.id),
    mergeTable<Preference, string>(db.preferences, data.preferences, (r) => r.key),
  ])
  const inserted = emptyCounts()
  let skipped = 0
  BACKUP_DATA_KEYS.forEach((key, index) => {
    inserted[key] = results[index].added
    skipped += results[index].skipped
  })
  return { mode: 'merge', inserted, skipped }
}

function restoreSearchCounts(counts: SearchCounts, mode: ImportMode): void {
  if (mode === 'replace') {
    saveSearchCounts(counts)
    return
  }
  const current = loadSearchCounts()
  const hasCurrentCounts = Object.values(current).some((value) => value > 0)
  if (!hasCurrentCounts) saveSearchCounts(counts)
}

/**
 * Applies a validated backup in one read-write transaction.
 * - merge: adds records whose ID is not in the database; skips existing IDs and
 *   existing preference keys without changing them. Company name conflicts with a
 *   different ID block the merge. Home counters are only filled when the browser has
 *   no counter values yet.
 * - replace: clears every table and writes the backup data. Activity events and
 *   preferences are replaced too, and home counters are restored from the backup.
 *   Cold DM links are not in backups, so they stay on this device.
 * If any database write fails, the transaction rolls back and the database is unchanged.
 */
export async function applyImport(
  db: TrackHireDatabase = defaultDb,
  backup: BackupFile,
  mode: ImportMode,
): Promise<ImportResult> {
  const integrityIssues = validateBackupIntegrity(backup.data)
  if (integrityIssues.length > 0) {
    throw new BackupImportError(
      'This backup contains duplicate IDs or links to missing records. Nothing was changed.',
    )
  }

  const result = await db.transaction(
    'rw',
    [
      db.companies,
      db.contacts,
      db.outreach,
      db.interviews,
      db.followUps,
      db.resumeVersions,
      db.savedLinks,
      db.activityEvents,
      db.preferences,
    ],
    async () => {
      if (mode === 'replace') return replaceAll(db, backup.data)
      return mergeAll(db, backup.data)
    },
  )
  restoreSearchCounts(backup.data.searchCounts, mode)
  return result
}

/** Human-readable table name for messages. */
export function backupTableLabel(key: BackupDataKey): string {
  return TABLE_LABELS[key]
}
