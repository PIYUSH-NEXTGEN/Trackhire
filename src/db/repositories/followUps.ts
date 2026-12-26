import type { TrackHireDatabase } from '@/db/database'
import { db as defaultDb } from '@/db/database'
import { newId } from '@/lib/id'
import { nowIso } from '@/lib/dates'
import type { FollowUp } from '@/types/domain'
import { RepositoryError } from '@/db/repositories/errors'
import { createActivityEventRepository } from '@/db/repositories/activityEvents'

export type CreateFollowUpInput = Omit<
  FollowUp,
  'id' | 'createdAt' | 'updatedAt' | 'status' | 'completedAt'
> & {
  status?: FollowUp['status']
}
export type UpdateFollowUpInput = Partial<
  Omit<FollowUp, 'id' | 'createdAt' | 'updatedAt'>
>

export function createFollowUpRepository(db: TrackHireDatabase = defaultDb) {
  const events = createActivityEventRepository(db)

  async function assertLinks(links: { applicationId?: string; outreachId?: string }): Promise<void> {
    if (links.applicationId) {
      const application = await db.applications.get(links.applicationId)
      if (!application) throw new RepositoryError('MISSING_REFERENCE', 'Selected application does not exist.')
    }
    if (links.outreachId) {
      const outreach = await db.outreach.get(links.outreachId)
      if (!outreach) throw new RepositoryError('MISSING_REFERENCE', 'Selected outreach record does not exist.')
    }
  }

  return {
    async list(): Promise<FollowUp[]> {
      const all = await db.followUps.toArray()
      return all.sort((a, b) => a.dueAt.localeCompare(b.dueAt))
    },

    async listByApplication(applicationId: string): Promise<FollowUp[]> {
      return db.followUps.where('applicationId').equals(applicationId).toArray()
    },

    async get(id: string): Promise<FollowUp | undefined> {
      return db.followUps.get(id)
    },

    async create(input: CreateFollowUpInput): Promise<FollowUp> {
      return db.transaction(
        'rw',
        [db.followUps, db.applications, db.outreach, db.activityEvents],
        async () => {
          await assertLinks(input)
          const now = nowIso()
          const followUp: FollowUp = {
            ...input,
            title: input.title.trim(),
            status: input.status ?? 'pending',
            id: newId(),
            createdAt: now,
            updatedAt: now,
          }
          await db.followUps.add(followUp)
          await events.append({
            entityType: 'followUp',
            entityId: followUp.id,
            eventType: 'follow_up.scheduled',
            description: `Follow-up scheduled: ${followUp.title}`,
            metadata: { dueAt: followUp.dueAt },
          })
          return followUp
        },
      )
    },

    async update(id: string, patch: UpdateFollowUpInput): Promise<FollowUp> {
      return db.transaction(
        'rw',
        [db.followUps, db.applications, db.outreach, db.activityEvents],
        async () => {
          const existing = await db.followUps.get(id)
          if (!existing) throw new RepositoryError('NOT_FOUND', 'Follow-up not found.')
          if (
            (patch.applicationId !== undefined && patch.applicationId !== existing.applicationId) ||
            (patch.outreachId !== undefined && patch.outreachId !== existing.outreachId)
          ) {
            await assertLinks(patch)
          }
          const now = nowIso()
          const updated: FollowUp = { ...existing, ...patch, id, updatedAt: now }
          if (patch.status === 'completed' && existing.status !== 'completed') {
            updated.completedAt = now
          } else if (patch.status === 'pending' && existing.status === 'completed') {
            updated.completedAt = undefined
          }
          await db.followUps.put(updated)

          if (patch.status !== undefined && patch.status !== existing.status) {
            if (patch.status === 'completed') {
              await events.append({
                entityType: 'followUp',
                entityId: id,
                eventType: 'follow_up.completed',
                description: `Follow-up completed: ${updated.title}`,
              })
            } else if (patch.status === 'pending') {
              await events.append({
                entityType: 'followUp',
                entityId: id,
                eventType: 'follow_up.rescheduled',
                description: `Follow-up reopened: ${updated.title}`,
                metadata: { dueAt: updated.dueAt },
              })
            } else {
              await events.append({
                entityType: 'followUp',
                entityId: id,
                eventType: 'follow_up.cancelled',
                description: `Follow-up cancelled: ${updated.title}`,
              })
            }
          } else if (patch.dueAt !== undefined && patch.dueAt !== existing.dueAt) {
            await events.append({
              entityType: 'followUp',
              entityId: id,
              eventType: 'follow_up.rescheduled',
              description: `Follow-up rescheduled: ${updated.title}`,
              metadata: { from: existing.dueAt, to: patch.dueAt },
            })
          }
          return updated
        },
      )
    },

    async remove(id: string): Promise<void> {
      return db.transaction('rw', [db.followUps], async () => {
        const existing = await db.followUps.get(id)
        if (!existing) throw new RepositoryError('NOT_FOUND', 'Follow-up not found.')
        await db.followUps.delete(id)
      })
    },
  }
}

export const followUpRepository = createFollowUpRepository()
