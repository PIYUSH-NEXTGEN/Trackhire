import type { TrackHireDatabase } from '@/db/database'
import { db as defaultDb } from '@/db/database'
import { newId } from '@/lib/id'
import { nowIso } from '@/lib/dates'
import type { Company } from '@/types/domain'
import { RepositoryError } from '@/db/repositories/errors'

export type CreateCompanyInput = Omit<Company, 'id' | 'createdAt' | 'updatedAt'>
export type UpdateCompanyInput = Partial<CreateCompanyInput>

export function createCompanyRepository(db: TrackHireDatabase = defaultDb) {
  async function assertUniqueName(name: string, excludeId?: string): Promise<void> {
    const normalized = name.trim().toLowerCase()
    const match = await db.companies
      .filter((c) => c.id !== excludeId && c.name.trim().toLowerCase() === normalized)
      .first()
    if (match) {
      throw new RepositoryError('DUPLICATE_COMPANY', `A company named "${match.name}" already exists.`)
    }
  }

  return {
    async list(): Promise<Company[]> {
      const all = await db.companies.toArray()
      return all.sort((a, b) => a.name.localeCompare(b.name))
    },

    async get(id: string): Promise<Company | undefined> {
      return db.companies.get(id)
    },

    async create(input: CreateCompanyInput): Promise<Company> {
      const name = input.name.trim()
      if (!name) throw new RepositoryError('MISSING_REFERENCE', 'Company name is required.')
      await assertUniqueName(name)
      const now = nowIso()
      const company: Company = {
        ...input,
        name,
        id: newId(),
        createdAt: now,
        updatedAt: now,
      }
      await db.companies.add(company)
      return company
    },

    async update(id: string, patch: UpdateCompanyInput): Promise<Company> {
      return db.transaction('rw', db.companies, async () => {
        const existing = await db.companies.get(id)
        if (!existing) throw new RepositoryError('NOT_FOUND', 'Company not found.')
        const name = patch.name !== undefined ? patch.name.trim() : existing.name
        if (!name) throw new RepositoryError('MISSING_REFERENCE', 'Company name is required.')
        if (name.toLowerCase() !== existing.name.trim().toLowerCase()) {
          await assertUniqueName(name, id)
        }
        const updated: Company = { ...existing, ...patch, name, id, updatedAt: nowIso() }
        await db.companies.put(updated)
        return updated
      })
    },

    /**
     * Deletes a company only when no applications, contacts, or outreach reference it.
     * Related records are never silently destroyed or orphaned.
     */
    async remove(id: string): Promise<void> {
      await db.transaction(
        'rw',
        [db.companies, db.applications, db.contacts, db.outreach],
        async () => {
          const existing = await db.companies.get(id)
          if (!existing) throw new RepositoryError('NOT_FOUND', 'Company not found.')
          const [appCount, contactCount, outreachCount] = await Promise.all([
            db.applications.where('companyId').equals(id).count(),
            db.contacts.where('companyId').equals(id).count(),
            db.outreach.where('companyId').equals(id).count(),
          ])
          if (appCount + contactCount + outreachCount > 0) {
            throw new RepositoryError(
              'COMPANY_HAS_DEPENDENTS',
              `Cannot delete "${existing.name}" while ${appCount} application(s), ${contactCount} contact(s), and ${outreachCount} outreach record(s) are linked to it.`,
            )
          }
          await db.companies.delete(id)
        },
      )
    },
  }
}

export const companyRepository = createCompanyRepository()
