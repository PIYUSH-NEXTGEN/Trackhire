import type { TrackitDatabase } from '@/db/database'
import { db as defaultDb } from '@/db/database'
import { RepositoryError } from '@/db/repositories/errors'
import { nowIso } from '@/lib/dates'
import { newId } from '@/lib/id'
import { MAX_FOLLOW_UP_DAYS, normalizeLinkUrl } from '@/lib/links'
import { SAVED_LINK_KINDS, type SavedLink, type SavedLinkKind } from '@/types/domain'

export interface CreateSavedLinkInput {
  kind: SavedLinkKind
  url: string
  followUpDays?: number
}

export interface UpdateSavedLinkInput {
  url: string
  followUpDays?: number
}

function validateFollowUpDays(days: number): number {
  if (!Number.isInteger(days) || days < 1 || days > MAX_FOLLOW_UP_DAYS) {
    throw new RepositoryError(
      'INVALID_URL',
      `Follow-up days must be a whole number from 1 to ${MAX_FOLLOW_UP_DAYS}.`,
    )
  }
  return days
}

export function createSavedLinkRepository(db: TrackitDatabase = defaultDb) {
  return {
    /** Saved links, newest first. Pass a kind to list one section only. */
    async list(kind?: SavedLinkKind): Promise<SavedLink[]> {
      const all = kind
        ? await db.savedLinks.where('kind').equals(kind).toArray()
        : await db.savedLinks.toArray()
      return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    },

    async create(input: CreateSavedLinkInput): Promise<SavedLink> {
      if (!(SAVED_LINK_KINDS as readonly string[]).includes(input.kind)) {
        throw new RepositoryError('INVALID_URL', 'Choose a valid saved link section.')
      }
      const url = normalizeLinkUrl(input.url)
      if (!url) {
        throw new RepositoryError(
          'INVALID_URL',
          'Paste a full web link, such as https://linkedin.com/jobs/view/123.',
        )
      }

      if (input.followUpDays !== undefined && input.kind !== 'coldDm') {
        throw new RepositoryError('INVALID_URL', 'Only cold DM links can have follow-up days.')
      }

      let followUpDays: number | undefined
      if (input.kind === 'coldDm' && input.followUpDays !== undefined) {
        if (
          !Number.isInteger(input.followUpDays) ||
          input.followUpDays < 1 ||
          input.followUpDays > MAX_FOLLOW_UP_DAYS
        ) {
          throw new RepositoryError(
            'INVALID_URL',
            `Follow-up days must be a whole number from 1 to ${MAX_FOLLOW_UP_DAYS}.`,
          )
        }
        followUpDays = input.followUpDays
      }

      return db.transaction('rw', [db.savedLinks], async () => {
        const existing = await db.savedLinks.where('kind').equals(input.kind).toArray()
        if (existing.some((link) => normalizeLinkUrl(link.url) === url)) {
          throw new RepositoryError('DUPLICATE_LINK', 'This link is already saved.')
        }
        const now = nowIso()
        const link: SavedLink = {
          id: newId(),
          kind: input.kind,
          url,
          ...(followUpDays !== undefined ? { followUpDays } : {}),
          createdAt: now,
          updatedAt: now,
        }
        await db.savedLinks.add(link)
        return link
      })
    },

    /** Marks a cold DM follow-up as done or not done. */
    async setFollowUpDone(id: string, done: boolean): Promise<SavedLink> {
      return db.transaction('rw', [db.savedLinks], async () => {
        const existing = await db.savedLinks.get(id)
        if (!existing) throw new RepositoryError('NOT_FOUND', 'Saved link not found.')
        if (existing.kind !== 'coldDm') {
          throw new RepositoryError('INVALID_URL', 'Only cold DM links have a follow-up.')
        }
        const updated: SavedLink = { ...existing, updatedAt: nowIso() }
        if (done) updated.followUpDone = true
        else delete updated.followUpDone
        await db.savedLinks.put(updated)
        return updated
      })
    },

    /** Adds or replaces follow-up days on a cold DM link. */
    async setFollowUpDays(id: string, days: number): Promise<SavedLink> {
      if (!Number.isInteger(days) || days < 1 || days > MAX_FOLLOW_UP_DAYS) {
        throw new RepositoryError(
          'INVALID_URL',
          `Follow-up days must be a whole number from 1 to ${MAX_FOLLOW_UP_DAYS}.`,
        )
      }
      return db.transaction('rw', [db.savedLinks], async () => {
        const existing = await db.savedLinks.get(id)
        if (!existing) throw new RepositoryError('NOT_FOUND', 'Saved link not found.')
        if (existing.kind !== 'coldDm') {
          throw new RepositoryError('INVALID_URL', 'Only cold DM links can have follow-up days.')
        }
        const updated: SavedLink = { ...existing, followUpDays: days, updatedAt: nowIso() }
        delete updated.followUpDone
        await db.savedLinks.put(updated)
        return updated
      })
    },

    /** Edits a saved link URL and, for cold DMs, its follow-up days. */
    async update(id: string, input: UpdateSavedLinkInput): Promise<SavedLink> {
      const url = normalizeLinkUrl(input.url)
      if (!url) {
        throw new RepositoryError(
          'INVALID_URL',
          'Paste a full web link, such as https://linkedin.com/jobs/view/123.',
        )
      }
      if (input.followUpDays !== undefined) {
        validateFollowUpDays(input.followUpDays)
      }

      return db.transaction('rw', [db.savedLinks], async () => {
        const existing = await db.savedLinks.get(id)
        if (!existing) throw new RepositoryError('NOT_FOUND', 'Saved link not found.')
        if (input.followUpDays !== undefined && existing.kind !== 'coldDm') {
          throw new RepositoryError('INVALID_URL', 'Only cold DM links can have follow-up days.')
        }

        const siblings = await db.savedLinks.where('kind').equals(existing.kind).toArray()
        if (siblings.some((link) => link.id !== id && normalizeLinkUrl(link.url) === url)) {
          throw new RepositoryError('DUPLICATE_LINK', 'This link is already saved.')
        }

        const updated: SavedLink = { ...existing, url, updatedAt: nowIso() }
        if (existing.kind === 'coldDm') {
          if (input.followUpDays === undefined) {
            delete updated.followUpDays
            delete updated.followUpDone
          } else {
            updated.followUpDays = input.followUpDays
            if (input.followUpDays !== existing.followUpDays) delete updated.followUpDone
          }
        }
        await db.savedLinks.put(updated)
        return updated
      })
    },

    async remove(id: string): Promise<void> {
      return db.transaction('rw', [db.savedLinks], async () => {
        const existing = await db.savedLinks.get(id)
        if (!existing) throw new RepositoryError('NOT_FOUND', 'Saved link not found.')
        await db.savedLinks.delete(id)
      })
    },
  }
}

export const savedLinkRepository = createSavedLinkRepository()
