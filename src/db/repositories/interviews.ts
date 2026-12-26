import type { TrackHireDatabase } from '@/db/database'
import { db as defaultDb } from '@/db/database'
import { newId } from '@/lib/id'
import { nowIso } from '@/lib/dates'
import type { Interview } from '@/types/domain'
import { RepositoryError } from '@/db/repositories/errors'
import { createActivityEventRepository } from '@/db/repositories/activityEvents'

export type CreateInterviewInput = Omit<Interview, 'id' | 'createdAt' | 'updatedAt'>
export type UpdateInterviewInput = Partial<CreateInterviewInput>

export function createInterviewRepository(db: TrackHireDatabase = defaultDb) {
  const events = createActivityEventRepository(db)

  async function assertApplicationExists(applicationId: string): Promise<void> {
    const application = await db.applications.get(applicationId)
    if (!application) throw new RepositoryError('MISSING_REFERENCE', 'Selected application does not exist.')
  }

  async function describeApplication(applicationId: string): Promise<string> {
    const application = await db.applications.get(applicationId)
    if (!application) return 'application'
    const company = await db.companies.get(application.companyId)
    return `${application.position} at ${company?.name ?? 'company'}`
  }

  return {
    async list(): Promise<Interview[]> {
      const all = await db.interviews.toArray()
      return all.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
    },

    async listByApplication(applicationId: string): Promise<Interview[]> {
      return db.interviews.where('applicationId').equals(applicationId).toArray()
    },

    async get(id: string): Promise<Interview | undefined> {
      return db.interviews.get(id)
    },

    async create(input: CreateInterviewInput): Promise<Interview> {
      return db.transaction('rw', [db.interviews, db.applications, db.companies, db.activityEvents], async () => {
        await assertApplicationExists(input.applicationId)
        const now = nowIso()
        const interview: Interview = {
          ...input,
          round: input.round.trim(),
          id: newId(),
          createdAt: now,
          updatedAt: now,
        }
        await db.interviews.add(interview)
        const target = await describeApplication(interview.applicationId)
        await events.append({
          entityType: 'interview',
          entityId: interview.id,
          eventType: 'interview.scheduled',
          description: `${interview.type} interview scheduled (${interview.round}) — ${target}`,
          metadata: { applicationId: interview.applicationId, scheduledAt: interview.scheduledAt },
        })
        return interview
      })
    },

    async update(id: string, patch: UpdateInterviewInput): Promise<Interview> {
      return db.transaction('rw', [db.interviews, db.applications, db.companies, db.activityEvents], async () => {
        const existing = await db.interviews.get(id)
        if (!existing) throw new RepositoryError('NOT_FOUND', 'Interview not found.')
        if (patch.applicationId !== undefined && patch.applicationId !== existing.applicationId) {
          await assertApplicationExists(patch.applicationId)
        }
        const updated: Interview = { ...existing, ...patch, id, updatedAt: nowIso() }
        await db.interviews.put(updated)
        if (patch.outcome !== undefined && patch.outcome !== existing.outcome) {
          const target = await describeApplication(updated.applicationId)
          await events.append({
            entityType: 'interview',
            entityId: id,
            eventType: 'interview.outcome_updated',
            description: `Interview outcome updated (${updated.round}) — ${target}`,
            metadata: { outcome: patch.outcome, applicationId: updated.applicationId },
          })
        }
        return updated
      })
    },

    async remove(id: string): Promise<void> {
      return db.transaction('rw', [db.interviews], async () => {
        const existing = await db.interviews.get(id)
        if (!existing) throw new RepositoryError('NOT_FOUND', 'Interview not found.')
        await db.interviews.delete(id)
      })
    },
  }
}

export const interviewRepository = createInterviewRepository()
