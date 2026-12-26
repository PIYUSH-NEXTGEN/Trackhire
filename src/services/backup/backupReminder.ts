import { db as defaultDb, type TrackHireDatabase } from '@/db/database'
import { isIsoInstant } from '@/services/backup/backupSchema'

/** Show a reminder after this many days without a backup export. */
export const BACKUP_REMINDER_DAYS = 14

const DAY_MS = 24 * 60 * 60 * 1000

export type BackupReminderReason = 'never' | 'old' | null

export interface BackupReminderState {
  /** ISO instant of the last export, when known. */
  lastBackupAt: string | null
  due: boolean
  /**
   * 'never': no backup export was recorded and the workspace is older than the limit.
   * 'old': the last backup export is older than the limit.
   */
  reason: BackupReminderReason
}

/**
 * Backup reminder rule:
 * - If a last backup time is stored, the reminder is due when it is more than
 *   BACKUP_REMINDER_DAYS days old.
 * - If no backup time is stored, the reminder is due when the oldest activity
 *   event is more than BACKUP_REMINDER_DAYS days old. New workspaces get time
 *   before the first reminder.
 */
export async function getBackupReminderState(
  db: TrackHireDatabase = defaultDb,
  now: Date = new Date(),
): Promise<BackupReminderState> {
  const stored = await db.preferences.get('lastBackupAt')
  const lastBackupAt =
    typeof stored?.value === 'string' && isIsoInstant(stored.value) ? stored.value : null
  const limit = BACKUP_REMINDER_DAYS * DAY_MS

  if (lastBackupAt) {
    const due = now.getTime() - Date.parse(lastBackupAt) > limit
    return { lastBackupAt, due, reason: due ? 'old' : null }
  }

  const oldestEvent = await db.activityEvents.orderBy('occurredAt').first()
  if (!oldestEvent) return { lastBackupAt: null, due: false, reason: null }
  const oldestTime = Date.parse(oldestEvent.occurredAt)
  const due = !Number.isNaN(oldestTime) && now.getTime() - oldestTime > limit
  return { lastBackupAt: null, due, reason: due ? 'never' : null }
}
