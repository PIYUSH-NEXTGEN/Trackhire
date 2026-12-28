import { db as defaultDb, type TrackHireDatabase } from '@/db/database'
import {
  loadSearchCounts,
  saveSearchCounts,
  type SearchCounts,
} from '@/features/landing/searchCounts'
import { normalizeLinkUrl } from '@/lib/links'
import type { SavedLink } from '@/types/domain'
import {
  BACKUP_DATA_KEYS,
  validateBackupFile,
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
  return data[key].map((record) => record.id)
}

function sortedKeys(keys: unknown[]): Set<string> {
  return new Set(keys.map((key) => String(key)))
}

function normalizedLinkKey(link: Pick<SavedLink, 'kind' | 'url'>): string {
  return `${link.kind}|${normalizeLinkUrl(link.url) ?? link.url}`
}

async function readExistingKeysInTransaction(
  db: TrackHireDatabase,
): Promise<Record<BackupDataKey, Set<string>>> {
  return {
    savedLinks: sortedKeys(await db.savedLinks.toCollection().primaryKeys()),
  }
}

/** Reads the saved link IDs currently in the database. */
export async function readExistingKeys(
  db: TrackHireDatabase = defaultDb,
): Promise<Record<BackupDataKey, Set<string>>> {
  return db.transaction('r', [db.savedLinks], () => readExistingKeysInTransaction(db))
}

export interface BackupPreview {
  exportedAt: string
  appVersion: string
  /** Number of records in each table of the backup. */
  counts: Record<BackupDataKey, number>
  /** Saved links in the backup. */
  totalRecords: number
  /** Incoming saved links whose ID already exists in this browser. */
  existing: Record<BackupDataKey, number>
  /** Incoming saved links that do not exist in this browser yet. */
  newRecords: number
  /** Incoming saved links that merge will skip because their ID already exists. */
  skippedRecords: number
}

function assertBackupValid(backup: BackupFile): void {
  const schemaIssues = validateBackupFile(backup)
  if (schemaIssues.length > 0) {
    throw new BackupImportError(
      `This backup is not valid. Nothing was changed. ${schemaIssues[0]}`,
    )
  }
  const integrityIssues = validateBackupIntegrity(backup.data)
  if (integrityIssues.length > 0) {
    throw new BackupImportError(
      `This backup contains duplicate IDs or links. Nothing was changed. ${integrityIssues[0]}`,
    )
  }
}

export async function previewImport(
  db: TrackHireDatabase = defaultDb,
  backup: BackupFile,
): Promise<BackupPreview> {
  assertBackupValid(backup)
  const data = backup.data
  return db.transaction('r', [db.savedLinks], async () => {
    const existingKeys = await readExistingKeysInTransaction(db)
    const dbLinks = await db.savedLinks.toArray()
    const existingUrls = new Set(dbLinks.map(normalizedLinkKey))
    const counts = emptyCounts()
    const existing = emptyCounts()

    for (const key of BACKUP_DATA_KEYS) {
      const keys = keysOfTable(data, key)
      counts[key] = keys.length
      existing[key] = data[key].filter((record) => {
        if (existingKeys[key].has(record.id)) return true
        if (record.kind === 'jobPortal' || record.kind === 'coldDm') {
          return existingUrls.has(normalizedLinkKey(record))
        }
        return false
      }).length
    }

    const totalExisting = BACKUP_DATA_KEYS.reduce((sum, key) => sum + existing[key], 0)
    const totalItems = BACKUP_DATA_KEYS.reduce((sum, key) => sum + counts[key], 0)

    return {
      exportedAt: backup.exportedAt,
      appVersion: backup.appVersion,
      counts,
      totalRecords: totalItems,
      existing,
      newRecords: totalItems - totalExisting,
      skippedRecords: totalExisting,
    }
  })
}

export interface ImportResult {
  mode: ImportMode
  /** Number of records added or replaced, per table. */
  inserted: Record<BackupDataKey, number>
  /** Number of incoming records skipped because their ID already existed (merge only). */
  skipped: number
}

function emptyCountsWithCounts(data: BackupData): Record<BackupDataKey, number> {
  const inserted = emptyCounts()
  for (const key of BACKUP_DATA_KEYS) inserted[key] = keysOfTable(data, key).length
  return inserted
}

async function replaceAll(
  db: TrackHireDatabase,
  data: BackupData,
): Promise<ImportResult> {
  await db.savedLinks.clear()
  if (data.savedLinks.length > 0) await db.savedLinks.bulkAdd(data.savedLinks)
  return { mode: 'replace', inserted: emptyCountsWithCounts(data), skipped: 0 }
}

async function mergeAll(db: TrackHireDatabase, data: BackupData): Promise<ImportResult> {
  const existing = await db.savedLinks.toArray()
  const existingKeys = new Set(existing.map((link) => link.id))
  const existingUrls = new Set(existing.map(normalizedLinkKey))
  const toAdd: SavedLink[] = data.savedLinks.filter(
    (link) => !existingKeys.has(link.id) && !existingUrls.has(normalizedLinkKey(link)),
  )
  if (toAdd.length > 0) await db.savedLinks.bulkAdd(toAdd)
  const inserted = emptyCounts()
  inserted.savedLinks = toAdd.length
  return { mode: 'merge', inserted, skipped: data.savedLinks.length - toAdd.length }
}

function restoreSearchCounts(counts: SearchCounts, mode: ImportMode): boolean {
  if (mode === 'replace') return saveSearchCounts(counts)
  const current = loadSearchCounts()
  const hasCurrentCounts = Object.values(current).some((value) => value > 0)
  if (hasCurrentCounts) return true
  return saveSearchCounts(counts)
}

function errorDetail(error: unknown): string {
  if (error instanceof Error && error.message.trim() !== '') return error.message.trim()
  if (typeof error === 'string' && error.trim() !== '') return error.trim()
  return ''
}

/**
 * Applies a validated backup in one read-write transaction.
 * - merge: adds saved links whose ID is not in the database; skips existing IDs.
 *   Home counters are only filled when the browser has no counter values yet.
 * - replace: clears the saved links and writes the backup links. Home counters are
 *   restored from the backup.
 * If any database write fails, the transaction rolls back and the database is unchanged.
 * If saving home counters to local storage fails after the database write, an error
 * says that the links were restored but the counters were not saved.
 * Errors are thrown with a clear message that says why the restore failed.
 */
export async function applyImport(
  db: TrackHireDatabase = defaultDb,
  backup: BackupFile,
  mode: ImportMode,
): Promise<ImportResult> {
  assertBackupValid(backup)
  if (mode !== 'merge' && mode !== 'replace') {
    throw new BackupImportError('Restore failed: unknown import mode. Nothing was changed.')
  }

  let result: ImportResult
  try {
    result = await db.transaction('rw', [db.savedLinks], async () => {
      if (mode === 'replace') return replaceAll(db, backup.data)
      return mergeAll(db, backup.data)
    })
  } catch (error) {
    if (error instanceof BackupImportError) throw error
    const detail = errorDetail(error)
    throw new BackupImportError(
      detail
        ? `Restore failed: ${detail} Nothing was changed.`
        : 'Restore failed while writing browser storage. Nothing was changed.',
    )
  }
  if (!restoreSearchCounts(backup.data.searchCounts, mode)) {
    throw new BackupImportError(
      'Saved links were restored, but home counters could not be saved because browser storage is full or blocked. Add the counters from the backup manually.',
    )
  }
  return result
}
