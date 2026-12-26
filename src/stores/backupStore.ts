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

export const useBackupReminderStore = create<BackupReminderStore>((set) => ({
  status: null,
  dismissed: false,

  refresh: async () => {
    try {
      const status = await getBackupReminderState()
      set({ status })
    } catch {
      // The reminder is not critical. Keep the previous state if storage cannot be read.
    }
  },

  markExported: (exportedAt) =>
    set({
      status: { lastBackupAt: exportedAt, due: false, reason: null },
      dismissed: false,
    }),

  dismiss: () => set({ dismissed: true }),
}))
