import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { DatabaseBackup, X } from 'lucide-react'
import { useBackupReminderStore } from '@/stores/backupStore'
import { BACKUP_REMINDER_DAYS } from '@/services/backup/backupReminder'

/**
 * Subtle banner shown when no backup export was recorded for a while.
 * Hidden on Settings, where the backup tools live, and after the user
 * dismisses it for this browser session. The reminder is a prompt, not a
 * claim that local storage is safe.
 */
export function BackupReminder() {
  const location = useLocation()
  const status = useBackupReminderStore((state) => state.status)
  const dismissed = useBackupReminderStore((state) => state.dismissed)
  const refresh = useBackupReminderStore((state) => state.refresh)
  const dismiss = useBackupReminderStore((state) => state.dismiss)

  useEffect(() => {
    void refresh()
  }, [refresh])

  if (!status?.due || dismissed || location.pathname === '/settings') return null

  const message =
    status.reason === 'old'
      ? `Your last backup export was more than ${BACKUP_REMINDER_DAYS} days ago.`
      : `You have not exported a backup yet. Your records live only in this browser.`

  return (
    <div
      role="region"
      aria-label="Backup reminder"
      className="border-b border-border bg-warning-soft px-4 py-2 text-xs text-warning sm:px-6 lg:px-8"
    >
      <div className="mx-auto flex max-w-6xl items-start gap-2.5">
        <DatabaseBackup size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
        <p className="min-w-0 flex-1">
          {message}{' '}
          <Link to="/settings#backup" className="font-medium underline underline-offset-2">
            Back up now
          </Link>
        </p>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss backup reminder"
          className="-mr-1 rounded p-0.5 hover:bg-warning/10"
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
