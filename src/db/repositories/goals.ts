import type { MiraiDatabase } from '@/db/database'
import { db as defaultDb } from '@/db/database'
import { newId } from '@/lib/id'
import { nowIso } from '@/lib/dates'
import type { Goal } from '@/types/domain'
import { RepositoryError } from '@/db/repositories/errors'

export type CreateGoalInput = Omit<Goal, 'id' | 'createdAt' | 'updatedAt'>
export type UpdateGoalInput = Partial<CreateGoalInput>

function validateTarget(target: number): void {
  if (!Number.isFinite(target) || target < 1 || !Number.isInteger(target)) {
    throw new RepositoryError('MISSING_REFERENCE', 'Goal target must be a positive whole number.')
  }
}

export function createGoalRepository(db: MiraiDatabase = defaultDb) {
  return {
    async list(): Promise<Goal[]> {
      const all = await db.goals.toArray()
      return all.sort((a, b) => a.activityType.localeCompare(b.activityType))
    },

    async get(id: string): Promise<Goal | undefined> {
      return db.goals.get(id)
    },

    async create(input: CreateGoalInput): Promise<Goal> {
      validateTarget(input.target)
      const now = nowIso()
      const goal: Goal = { ...input, id: newId(), createdAt: now, updatedAt: now }
      await db.goals.add(goal)
      return goal
    },

    async update(id: string, patch: UpdateGoalInput): Promise<Goal> {
      return db.transaction('rw', db.goals, async () => {
        const existing = await db.goals.get(id)
        if (!existing) throw new RepositoryError('NOT_FOUND', 'Goal not found.')
        if (patch.target !== undefined) validateTarget(patch.target)
        const updated: Goal = { ...existing, ...patch, id, updatedAt: nowIso() }
        await db.goals.put(updated)
        return updated
      })
    },

    async remove(id: string): Promise<void> {
      await db.transaction('rw', db.goals, async () => {
        const existing = await db.goals.get(id)
        if (!existing) throw new RepositoryError('NOT_FOUND', 'Goal not found.')
        await db.goals.delete(id)
      })
    },
  }
}

export const goalRepository = createGoalRepository()
