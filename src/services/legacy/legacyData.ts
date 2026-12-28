import type { TrackHireDatabase } from '@/db/database'
import { db as defaultDb } from '@/db/database'

/** Tables kept from schema versions 1 and 2 for existing databases. */
export const LEGACY_TABLE_NAMES = [
  'companies',
  'applications',
  'contacts',
  'outreach',
  'interviews',
  'followUps',
  'activityEvents',
  'resumeVersions',
  'goals',
] as const

export type LegacyTableName = (typeof LEGACY_TABLE_NAMES)[number]

export const LEGACY_EXPORT_FORMAT = 'trackhire-legacy-export'
export const LEGACY_EXPORT_VERSION = 1

export type LegacyDataCounts = Record<LegacyTableName, number>

export interface LegacyDataExport {
  format: typeof LEGACY_EXPORT_FORMAT
  formatVersion: typeof LEGACY_EXPORT_VERSION
  exportedAt: string
  data: Record<LegacyTableName, unknown[]>
}

/** Tables from older schemas that exist in this database. */
function existingLegacyTables(db: TrackHireDatabase): LegacyTableName[] {
  const names = new Set(db.tables.map((table) => table.name))
  return LEGACY_TABLE_NAMES.filter((name) => names.has(name))
}

export async function getLegacyDataCounts(
  db: TrackHireDatabase = defaultDb,
): Promise<LegacyDataCounts> {
  const existingNames = existingLegacyTables(db)
  const existing = new Set(existingNames)
  const tables = existingNames.map((name) => db.table(name))
  const entries =
    tables.length === 0
      ? LEGACY_TABLE_NAMES.map((name) => [name, 0] as const)
      : await db.transaction('r', tables, async () =>
          Promise.all(
            LEGACY_TABLE_NAMES.map(async (name) => {
              const count = existing.has(name) ? await db.table(name).count() : 0
              return [name, count] as const
            }),
          ),
        )
  return Object.fromEntries(entries) as LegacyDataCounts
}

/**
 * Reads every legacy table in one read transaction so the snapshot is consistent.
 * This export is separate from the normal backup and cannot be restored by TrackHire.
 */
export async function createLegacyDataExport(
  db: TrackHireDatabase = defaultDb,
  now: () => string = () => new Date().toISOString(),
): Promise<LegacyDataExport> {
  const existing = existingLegacyTables(db)
  const tables = existing.map((name) => db.table(name))
  const rows = await db.transaction('r', tables, async () => {
    const entries = await Promise.all(
      LEGACY_TABLE_NAMES.map(async (name) => {
        const records = existing.includes(name) ? await db.table(name).toArray() : []
        return [name, records] as const
      }),
    )
    return Object.fromEntries(entries) as Record<LegacyTableName, unknown[]>
  })
  return {
    format: LEGACY_EXPORT_FORMAT,
    formatVersion: LEGACY_EXPORT_VERSION,
    exportedAt: now(),
    data: rows,
  }
}

export function serializeLegacyDataExport(exported: LegacyDataExport): string {
  return JSON.stringify(exported, null, 2)
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** Predictable file name in UTC: trackhire-legacy-YYYYMMDD-HHmmss.json. */
export function legacyExportFilename(exportedAt: string): string {
  const date = new Date(exportedAt)
  if (Number.isNaN(date.getTime())) return 'trackhire-legacy.json'
  const stamp = `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}-${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}`
  return `trackhire-legacy-${stamp}.json`
}

/** Deletes all rows from the legacy tables. The tables stay in the schema, empty. */
export async function clearLegacyData(db: TrackHireDatabase = defaultDb): Promise<void> {
  const tables = existingLegacyTables(db).map((name) => db.table(name))
  if (tables.length === 0) return
  await db.transaction('rw', tables, async () => {
    for (const table of tables) {
      await table.clear()
    }
  })
}
