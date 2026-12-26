import type { TrackHireDatabase } from '@/db/database'
import { db as defaultDb } from '@/db/database'
import { newId } from '@/lib/id'
import { nowIso } from '@/lib/dates'
import type { Outreach } from '@/types/domain'
import { isOutreachSentStatus } from '@/constants/outreach'
import { RepositoryError } from '@/db/repositories/errors'
import { createActivityEventRepository } from '@/db/repositories/activityEvents'

export type CreateOutreachInput = Omit<Outreach, 'id' | 'createdAt' | 'updatedAt'>
export type UpdateOutreachInput = Partial<CreateOutreachInput>

export function createOutreachRepository(db: TrackHireDatabase = defaultDb) {
  const events = createActivityEventRepository(db)

  async function assertReferences(input: {
    companyId?: string
    contactId?: string
    applicationId?: string
  }): Promise<void> {
    if (input.companyId !== undefined) {
      const company = await db.companies.get(input.companyId)
      if (!company) throw new RepositoryError('MISSING_REFERENCE', 'Selected company does not exist.')
    }
    if (input.contactId) {
      const contact = await db.contacts.get(input.contactId)
      if (!contact) throw new RepositoryError('MISSING_REFERENCE', 'Selected contact does not exist.')
    }
    if (input.applicationId) {
      const application = await db.applications.get(input.applicationId)
      if (!application) {
        throw new RepositoryError('MISSING_REFERENCE', 'Selected application does not exist.')
      }
    }
  }

  return {
    async list(): Promise<Outreach[]> {
      const all = await db.outreach.toArray()
      return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    },

    async listByCompany(companyId: string): Promise<Outreach[]> {
      return db.outreach.where('companyId').equals(companyId).toArray()
    },

    async listByContact(contactId: string): Promise<Outreach[]> {
      return db.outreach.where('contactId').equals(contactId).toArray()
    },

    async listByApplication(applicationId: string): Promise<Outreach[]> {
      return db.outreach.where('applicationId').equals(applicationId).toArray()
    },

    async get(id: string): Promise<Outreach | undefined> {
      return db.outreach.get(id)
    },

    async create(input: CreateOutreachInput): Promise<Outreach> {
      return db.transaction('rw', [db.outreach, db.companies, db.contacts, db.applications, db.activityEvents], async () => {
        await assertReferences(input)
        const now = nowIso()
        const outreach: Outreach = {
          ...input,
          id: newId(),
          createdAt: now,
          updatedAt: now,
        }
        await db.outreach.add(outreach)
        const company = await db.companies.get(outreach.companyId)
        const sent = isOutreachSentStatus(outreach.responseStatus)
        await events.append({
          entityType: 'outreach',
          entityId: outreach.id,
          eventType: sent ? 'outreach.sent' : 'outreach.created',
          description: `${outreach.type} recorded for ${company?.name ?? 'company'}`,
          metadata: { responseStatus: outreach.responseStatus, type: outreach.type },
        })
        if (outreach.responseStatus === 'Replied') {
          await events.append({
            entityType: 'outreach',
            entityId: outreach.id,
            eventType: 'outreach.replied',
            description: `Reply received from ${company?.name ?? 'company'}`,
            metadata: { type: outreach.type },
          })
        }
        return outreach
      })
    },

    async update(id: string, patch: UpdateOutreachInput): Promise<Outreach> {
      return db.transaction('rw', [db.outreach, db.companies, db.contacts, db.applications, db.activityEvents], async () => {
        const existing = await db.outreach.get(id)
        if (!existing) throw new RepositoryError('NOT_FOUND', 'Outreach record not found.')
        await assertReferences({
          companyId: patch.companyId !== undefined && patch.companyId !== existing.companyId ? patch.companyId : undefined,
          contactId: patch.contactId !== undefined && patch.contactId !== existing.contactId ? patch.contactId : undefined,
          applicationId:
            patch.applicationId !== undefined && patch.applicationId !== existing.applicationId
              ? patch.applicationId
              : undefined,
        })
        const updated: Outreach = { ...existing, ...patch, id, updatedAt: nowIso() }
        await db.outreach.put(updated)
        if (patch.responseStatus !== undefined && patch.responseStatus !== existing.responseStatus) {
          const company = await db.companies.get(updated.companyId)
          const companyName = company?.name ?? 'company'
          if (patch.responseStatus === 'Replied') {
            await events.append({
              entityType: 'outreach',
              entityId: id,
              eventType: 'outreach.replied',
              description: `Reply received from ${companyName}`,
              metadata: { from: existing.responseStatus, to: patch.responseStatus, type: updated.type },
            })
          } else if (patch.responseStatus === 'No Response') {
            await events.append({
              entityType: 'outreach',
              entityId: id,
              eventType: 'outreach.no_response',
              description: `No response recorded for ${companyName}`,
              metadata: { from: existing.responseStatus, to: patch.responseStatus, type: updated.type },
            })
          } else {
            await events.append({
              entityType: 'outreach',
              entityId: id,
              eventType: 'outreach.status_changed',
              description: `Outreach status changed from ${existing.responseStatus} to ${patch.responseStatus}`,
              metadata: { from: existing.responseStatus, to: patch.responseStatus, type: updated.type },
            })
          }
        }
        return updated
      })
    },

    /** Detaches follow-ups that reference this outreach record, then deletes it. */
    async remove(id: string): Promise<void> {
      await db.transaction('rw', [db.outreach, db.followUps], async () => {
        const existing = await db.outreach.get(id)
        if (!existing) throw new RepositoryError('NOT_FOUND', 'Outreach record not found.')
        const followUps = await db.followUps.where('outreachId').equals(id).toArray()
        await db.followUps.bulkPut(
          followUps.map((f) => ({ ...f, outreachId: undefined, updatedAt: nowIso() })),
        )
        await db.outreach.delete(id)
      })
    },
  }
}

export const outreachRepository = createOutreachRepository()
