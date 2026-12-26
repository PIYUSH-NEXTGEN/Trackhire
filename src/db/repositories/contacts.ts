import type { TrackHireDatabase } from '@/db/database'
import { db as defaultDb } from '@/db/database'
import { newId } from '@/lib/id'
import { nowIso } from '@/lib/dates'
import type { Contact } from '@/types/domain'
import { RepositoryError } from '@/db/repositories/errors'

export type CreateContactInput = Omit<Contact, 'id' | 'createdAt' | 'updatedAt'>
export type UpdateContactInput = Partial<CreateContactInput>

export function createContactRepository(db: TrackHireDatabase = defaultDb) {
  async function assertCompanyExists(companyId: string | undefined): Promise<void> {
    if (!companyId) return
    const company = await db.companies.get(companyId)
    if (!company) throw new RepositoryError('MISSING_REFERENCE', 'Selected company does not exist.')
  }

  return {
    async list(): Promise<Contact[]> {
      const all = await db.contacts.toArray()
      return all.sort((a, b) => a.name.localeCompare(b.name))
    },

    async listByCompany(companyId: string): Promise<Contact[]> {
      return db.contacts.where('companyId').equals(companyId).toArray()
    },

    async get(id: string): Promise<Contact | undefined> {
      return db.contacts.get(id)
    },

    async create(input: CreateContactInput): Promise<Contact> {
      return db.transaction('rw', [db.contacts, db.companies], async () => {
        await assertCompanyExists(input.companyId)
        const now = nowIso()
        const contact: Contact = {
          ...input,
          name: input.name.trim(),
          id: newId(),
          createdAt: now,
          updatedAt: now,
        }
        await db.contacts.add(contact)
        return contact
      })
    },

    async update(id: string, patch: UpdateContactInput): Promise<Contact> {
      return db.transaction('rw', [db.contacts, db.companies], async () => {
        const existing = await db.contacts.get(id)
        if (!existing) throw new RepositoryError('NOT_FOUND', 'Contact not found.')
        if (patch.companyId !== undefined && patch.companyId !== existing.companyId) {
          await assertCompanyExists(patch.companyId)
        }
        const updated: Contact = { ...existing, ...patch, id, updatedAt: nowIso() }
        await db.contacts.put(updated)
        return updated
      })
    },

    /** Detaches outreach records that reference this contact, then deletes it. */
    async remove(id: string): Promise<void> {
      await db.transaction('rw', [db.contacts, db.outreach], async () => {
        const existing = await db.contacts.get(id)
        if (!existing) throw new RepositoryError('NOT_FOUND', 'Contact not found.')
        const outreach = await db.outreach.where('contactId').equals(id).toArray()
        await db.outreach.bulkPut(
          outreach.map((o) => ({ ...o, contactId: undefined, updatedAt: nowIso() })),
        )
        await db.contacts.delete(id)
      })
    },
  }
}

export const contactRepository = createContactRepository()
