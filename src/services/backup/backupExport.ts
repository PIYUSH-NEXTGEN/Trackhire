import { db as defaultDb, type TrackHireDatabase } from '@/db/database'
import {
  loadSearchCounts,
  normalizeSearchCounts,
  type SearchCounts,
} from '@/features/landing/searchCounts'
import {
  APP_VERSION,
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  BACKUP_SCHEMA_VERSION,
  type BackupData,
  type BackupFile,
} from '@/services/backup/backupSchema'
import type { SavedLink } from '@/types/domain'

export interface ExportOptions {
  /** Include cold DM links in the export. Defaults to false. */
  includeColdDm?: boolean
}

function sortById<T extends { id: string }>(records: T[]): T[] {
  return [...records].sort((a, b) => a.id.localeCompare(b.id))
}

/**
 * Reads the export data in one read transaction so the snapshot is consistent.
 * Exports contain only home-page counters and saved links: job portal links always,
 * and cold DM links only when `includeColdDm` is true.
 */
export async function collectBackupData(
  db: TrackHireDatabase = defaultDb,
  loadCounts: () => SearchCounts = loadSearchCounts,
  options: ExportOptions = {},
): Promise<BackupData> {
  return db.transaction('r', [db.savedLinks], async () => {
    const savedLinks = await db.savedLinks.toArray()
    const included = savedLinks.filter(
      (link) =>
        link.kind === 'jobPortal' || (link.kind === 'coldDm' && Boolean(options.includeColdDm)),
    )
    return {
      savedLinks: sortById(included) as SavedLink[],
      searchCounts: normalizeSearchCounts(loadCounts()),
    }
  })
}

/** Builds a versioned backup from the current database and home-counter snapshot. */
export async function createBackup(
  db: TrackHireDatabase = defaultDb,
  now: () => string = () => new Date().toISOString(),
  loadCounts: () => SearchCounts = loadSearchCounts,
  options: ExportOptions = {},
): Promise<BackupFile> {
  const data = await collectBackupData(db, loadCounts, options)
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: now(),
    appVersion: APP_VERSION,
    data,
  }
}

export function serializeBackup(backup: BackupFile): string {
  return JSON.stringify(backup, null, 2)
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** Predictable file name in UTC: trackhire-backup-YYYYMMDD-HHmmss.json. */
export function backupFilename(exportedAt: string): string {
  const date = new Date(exportedAt)
  if (Number.isNaN(date.getTime())) return 'trackhire-backup.json'
  const stamp = `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}-${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}`
  return `trackhire-backup-${stamp}.json`
}
