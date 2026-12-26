import { db as defaultDb, type MiraiDatabase } from '@/db/database'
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
 */
export async function collectBackupData(db: MiraiDatabase = defaultDb): Promise<BackupData> {
  return db.transaction(
    'r',
    [
      db.companies,
      db.applications,
      db.contacts,
      db.outreach,
      db.interviews,
      db.followUps,
      db.resumeVersions,
      db.goals,
      db.activityEvents,
      db.preferences,
    ],
    async () => {
      const [
        companies,
        applications,
        contacts,
        outreach,
        interviews,
        followUps,
        resumeVersions,
        goals,
        activityEvents,
        preferences,
      ] = await Promise.all([
        db.companies.toArray(),
        db.applications.toArray(),
        db.contacts.toArray(),
        db.outreach.toArray(),
        db.interviews.toArray(),
        db.followUps.toArray(),
        db.resumeVersions.toArray(),
        db.goals.toArray(),
        db.activityEvents.toArray(),
        db.preferences.toArray(),
      ])
      return {
        companies: sortById(companies),
        applications: sortById(applications),
        contacts: sortById(contacts),
        outreach: sortById(outreach),
        interviews: sortById(interviews),
        followUps: sortById(followUps),
        resumeVersions: sortById(resumeVersions),
        goals: sortById(goals),
        activityEvents: sortById(activityEvents),
        preferences: [...preferences].sort((a, b) => a.key.localeCompare(b.key)),
      }
    },
  )
}

/** Builds a versioned backup from the current database snapshot. */
export async function createBackup(
  db: MiraiDatabase = defaultDb,
  now: () => string = () => new Date().toISOString(),
): Promise<BackupFile> {
  const data = await collectBackupData(db)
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

/** Predictable file name in UTC: mirai-backup-YYYYMMDD-HHmmss.json. */
export function backupFilename(exportedAt: string): string {
  const date = new Date(exportedAt)
  if (Number.isNaN(date.getTime())) return 'mirai-backup.json'
  const stamp = `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}-${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}`
  return `mirai-backup-${stamp}.json`
}
