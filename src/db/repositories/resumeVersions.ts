import type { TrackHireDatabase } from '@/db/database'
import { db as defaultDb } from '@/db/database'
import { newId } from '@/lib/id'
import { nowIso } from '@/lib/dates'
import type { ResumeVersion } from '@/types/domain'
import { RepositoryError } from '@/db/repositories/errors'

export type CreateResumeVersionInput = Omit<ResumeVersion, 'id' | 'createdAt' | 'updatedAt'>
export type UpdateResumeVersionInput = Partial<CreateResumeVersionInput>

export function createResumeVersionRepository(db: TrackHireDatabase = defaultDb) {
  return {
    async list(): Promise<ResumeVersion[]> {
      const all = await db.resumeVersions.toArray()
      return all.sort((a, b) => a.name.localeCompare(b.name))
    },

    async get(id: string): Promise<ResumeVersion | undefined> {
      return db.resumeVersions.get(id)
    },

    async create(input: CreateResumeVersionInput): Promise<ResumeVersion> {
      const now = nowIso()
      const version: ResumeVersion = {
        ...input,
        name: input.name.trim(),
        id: newId(),
        createdAt: now,
        updatedAt: now,
      }
      await db.resumeVersions.add(version)
      return version
    },

    async update(id: string, patch: UpdateResumeVersionInput): Promise<ResumeVersion> {
      return db.transaction('rw', db.resumeVersions, async () => {
        const existing = await db.resumeVersions.get(id)
        if (!existing) throw new RepositoryError('NOT_FOUND', 'Resume version not found.')
        const updated: ResumeVersion = { ...existing, ...patch, id, updatedAt: nowIso() }
        await db.resumeVersions.put(updated)
        return updated
      })
    },

    /** Detaches applications that used this resume version, then deletes it. */
    async remove(id: string): Promise<void> {
      await db.transaction('rw', [db.resumeVersions, db.applications], async () => {
        const existing = await db.resumeVersions.get(id)
        if (!existing) throw new RepositoryError('NOT_FOUND', 'Resume version not found.')
        const applications = await db.applications
          .filter((a) => a.resumeVersionId === id)
          .toArray()
        await db.applications.bulkPut(
          applications.map((a) => ({
            ...a,
            resumeVersionId: undefined,
            updatedAt: nowIso(),
          })),
        )
        await db.resumeVersions.delete(id)
      })
    },
  }
}

export const resumeVersionRepository = createResumeVersionRepository()
