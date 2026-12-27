import type { TrackHireDatabase } from '@/db/database'
import { db as defaultDb } from '@/db/database'
import { newId } from '@/lib/id'
import { nowIso } from '@/lib/dates'
import type { Application } from '@/types/domain'
import { RepositoryError } from '@/db/repositories/errors'
import { createActivityEventRepository } from '@/db/repositories/activityEvents'

export const UNTITLED_ROLE = 'Untitled role'

export type CreateApplicationInput = Omit<Application, 'id' | 'createdAt' | 'updatedAt'>
export type UpdateApplicationInput = Partial<CreateApplicationInput>

export function createApplicationRepository(db: TrackHireDatabase = defaultDb) {
  const events = createActivityEventRepository(db)

  async function assertCompanyExists(companyId: string): Promise<void> {
    const company = await db.companies.get(companyId)
    if (!company) throw new RepositoryError('MISSING_REFERENCE', 'Selected company does not exist.')
  }

  async function assertResumeVersionExists(resumeVersionId: string | undefined): Promise<void> {
    if (!resumeVersionId) return
    const resume = await db.resumeVersions.get(resumeVersionId)
    if (!resume) throw new RepositoryError('MISSING_REFERENCE', 'Selected resume version does not exist.')
  }

  return {
    async list(): Promise<Application[]> {
      const all = await db.applications.toArray()
      return all.sort((a, b) => b.applicationDate.localeCompare(a.applicationDate))
    },

    async listByCompany(companyId: string): Promise<Application[]> {
      return db.applications.where('companyId').equals(companyId).toArray()
    },

    async get(id: string): Promise<Application | undefined> {
      return db.applications.get(id)
    },

    async create(input: CreateApplicationInput): Promise<Application> {
      return db.transaction('rw', [db.applications, db.companies, db.resumeVersions, db.activityEvents], async () => {
        await assertCompanyExists(input.companyId)
        await assertResumeVersionExists(input.resumeVersionId)
        const now = nowIso()
        const application: Application = {
          ...input,
          position: input.position.trim() || UNTITLED_ROLE,
          id: newId(),
          createdAt: now,
          updatedAt: now,
        }
        await db.applications.add(application)
        const company = await db.companies.get(input.companyId)
        await events.append({
          entityType: 'application',
          entityId: application.id,
          eventType: 'application.created',
          description: input.position.trim()
            ? `Application created for ${application.position} at ${company?.name ?? 'company'}`
            : `Application created at ${company?.name ?? 'company'}`,
          metadata: { status: application.status },
        })
        return application
      })
    },

    async update(id: string, patch: UpdateApplicationInput): Promise<Application> {
      return db.transaction(
        'rw',
        [db.applications, db.companies, db.resumeVersions, db.activityEvents],
        async () => {
          const existing = await db.applications.get(id)
          if (!existing) throw new RepositoryError('NOT_FOUND', 'Application not found.')
          if (patch.companyId !== undefined && patch.companyId !== existing.companyId) {
            await assertCompanyExists(patch.companyId)
          }
          if (
            patch.resumeVersionId !== undefined &&
            patch.resumeVersionId !== existing.resumeVersionId
          ) {
            await assertResumeVersionExists(patch.resumeVersionId)
          }
          const updated: Application = {
            ...existing,
            ...patch,
            id,
            updatedAt: nowIso(),
          }
          await db.applications.put(updated)
          if (patch.status !== undefined && patch.status !== existing.status) {
            await events.append({
              entityType: 'application',
              entityId: id,
              eventType: 'application.status_changed',
              description: `Status changed from ${existing.status} to ${patch.status}`,
              metadata: { from: existing.status, to: patch.status },
            })
          }
          return updated
        },
      )
    },

    /**
     * Deletes an application with its interviews. Outreach and follow-ups that
     * reference it are detached and kept. Activity events are kept as history.
     */
    async remove(id: string): Promise<void> {
      await db.transaction(
        'rw',
        [db.applications, db.interviews, db.outreach, db.followUps],
        async () => {
          const existing = await db.applications.get(id)
          if (!existing) throw new RepositoryError('NOT_FOUND', 'Application not found.')
          await db.interviews.where('applicationId').equals(id).delete()
          const outreach = await db.outreach.where('applicationId').equals(id).toArray()
          await db.outreach.bulkPut(
            outreach.map((o) => ({
              ...o,
              applicationId: undefined,
              updatedAt: nowIso(),
            })),
          )
          const followUps = await db.followUps.where('applicationId').equals(id).toArray()
          await db.followUps.bulkPut(
            followUps.map((f) => ({
              ...f,
              applicationId: undefined,
              updatedAt: nowIso(),
            })),
          )
          await db.applications.delete(id)
        },
      )
    },
  }
}

export const applicationRepository = createApplicationRepository()
