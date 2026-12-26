import type { TrackHireDatabase } from '@/db/database'
import { db as defaultDb } from '@/db/database'

export function createPreferencesRepository(db: TrackHireDatabase = defaultDb) {
  return {
    async get<T>(key: string, fallback: T): Promise<T> {
      const row = await db.preferences.get(key)
      return row === undefined ? fallback : (row.value as T)
    },

    async set(key: string, value: unknown): Promise<void> {
      await db.preferences.put({ key, value })
    },

    async remove(key: string): Promise<void> {
      await db.preferences.delete(key)
    },

    async getAll(): Promise<Record<string, unknown>> {
      const rows = await db.preferences.toArray()
      return Object.fromEntries(rows.map((row) => [row.key, row.value]))
    },
  }
}

export const preferencesRepository = createPreferencesRepository()
