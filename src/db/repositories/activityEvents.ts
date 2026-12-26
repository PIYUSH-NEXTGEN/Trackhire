import type { TrackHireDatabase } from '@/db/database'
import { db as defaultDb } from '@/db/database'
import { newId } from '@/lib/id'
import { nowIso } from '@/lib/dates'
import type { ActivityEntityType, ActivityEvent } from '@/types/domain'

export type ActivityEventInput = {
  entityType: ActivityEntityType
  entityId: string
  eventType: string
  description: string
  occurredAt?: string
  metadata?: Record<string, unknown>
}

export function createActivityEventRepository(db: TrackHireDatabase = defaultDb) {
  return {
    /** Append an event. Call inside an existing transaction when it must be atomic with the change. */
    async append(input: ActivityEventInput): Promise<ActivityEvent> {
      const event: ActivityEvent = {
        id: newId(),
        entityType: input.entityType,
        entityId: input.entityId,
        eventType: input.eventType,
        description: input.description,
        occurredAt: input.occurredAt ?? nowIso(),
        ...(input.metadata ? { metadata: input.metadata } : {}),
      }
      await db.activityEvents.add(event)
      return event
    },

    async listRecent(limit = 20): Promise<ActivityEvent[]> {
      const events = await db.activityEvents.orderBy('occurredAt').reverse().limit(limit).toArray()
      return events
    },

    async listByEntity(entityType: ActivityEntityType, entityId: string): Promise<ActivityEvent[]> {
      const events = await db.activityEvents
        .where('entityId')
        .equals(entityId)
        .filter((e) => e.entityType === entityType)
        .toArray()
      return events.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
    },

    async listByEventType(eventType: string): Promise<ActivityEvent[]> {
      return db.activityEvents.where('eventType').equals(eventType).toArray()
    },

    async listAll(): Promise<ActivityEvent[]> {
      return db.activityEvents.toArray()
    },

    /** All events, newest first. */
    async listAllSorted(): Promise<ActivityEvent[]> {
      return db.activityEvents.orderBy('occurredAt').reverse().toArray()
    },
  }
}

export const activityEventRepository = createActivityEventRepository()
