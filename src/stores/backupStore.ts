import { create } from 'zustand'
import {
  getBackupReminderState,
  type BackupReminderState,
} from '@/services/backup/backupReminder'

interface BackupReminderStore {
  status: BackupReminderState | null
  /** Hidden for this browser session after the user dismisses it. */
  dismissed: boolean
  refresh: () => Promise<void>
  markExported: (exportedAt: string) => void
  dismiss: () => void
}

export const useBackupReminderStore = create<BackupReminderStore>((set) => {
  let refreshVersion = 0

  return {
    status: null,
    dismissed: false,

    refresh: async () => {
      const request = ++refreshVersion
      try {
        const status = await getBackupReminderState()
        if (request !== refreshVersion) return
        set({ status })
      } catch {
        // The reminder is not critical. Keep the previous state if storage cannot be read.
      }
    },

    markExported: (exportedAt) => {
      refreshVersion += 1
      set({
        status: { lastBackupAt: exportedAt, due: false, reason: null },
        dismissed: false,
      })
    },

    dismiss: () => set({ dismissed: true }),
  }
})
