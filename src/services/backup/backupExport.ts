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

function sortById<T extends { id: string }>(records: T[]): T[] {
  return [...records].sort((a, b) => a.id.localeCompare(b.id))
}

/**
 * Reads every table in one read transaction so the snapshot is consistent.
 * Records are sorted by ID (preferences by key) for stable files and diffs.
 * Cold DM links are left out so they never leave the browser in a backup.
 */
export async function collectBackupData(
  db: TrackHireDatabase = defaultDb,
  loadCounts: () => SearchCounts = loadSearchCounts,
): Promise<BackupData> {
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
        db.companies.toArray(),
        db.contacts.toArray(),
        db.outreach.toArray(),
        db.interviews.toArray(),
        db.followUps.toArray(),
        db.resumeVersions.toArray(),
        db.savedLinks.toArray(),
        db.activityEvents.toArray(),
        db.preferences.toArray(),
      ])
      return {
        companies: sortById(companies),
        contacts: sortById(contacts),
        outreach: sortById(outreach),
        interviews: sortById(interviews),
        followUps: sortById(followUps),
        resumeVersions: sortById(resumeVersions),
        // Exports include job portal links only. Cold DM links stay on this device.
        savedLinks: sortById(savedLinks.filter((link) => link.kind === 'jobPortal')),
        activityEvents: sortById(activityEvents),
        preferences: [...preferences].sort((a, b) => a.key.localeCompare(b.key)),
        searchCounts: normalizeSearchCounts(loadCounts()),
      }
    },
  )
}

/** Builds a versioned backup from the current database and home-counter snapshot. */
export async function createBackup(
  db: TrackHireDatabase = defaultDb,
  now: () => string = () => new Date().toISOString(),
  loadCounts: () => SearchCounts = loadSearchCounts,
): Promise<BackupFile> {
  const data = await collectBackupData(db, loadCounts)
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
