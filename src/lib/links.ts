import { addDays } from 'date-fns'
import { fromLocalDate, toLocalDate } from '@/lib/dates'
import type { ISODate, ISODateTime } from '@/types/domain'

export const MAX_LINK_LENGTH = 1000
export const MAX_FOLLOW_UP_DAYS = 365

const HAS_SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/

/**
 * Normalizes a pasted web link. Adds https:// when no scheme is given and
 * accepts only http and https links with a domain name. Returns null otherwise.
 */
export function normalizeLinkUrl(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed || trimmed.length > MAX_LINK_LENGTH || /\s/.test(trimmed)) return null

  const candidate = HAS_SCHEME_RE.test(trimmed) ? trimmed : `https://${trimmed}`
  let url: URL
  try {
    url = new URL(candidate)
  } catch {
    return null
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  if (!url.hostname || !url.hostname.includes('.')) return null
  if (url.toString().length > MAX_LINK_LENGTH) return null
  return url.toString()
}

export interface LinkDescription {
  /** Host name without a leading "www.". */
  host: string
  /** Path and query shown under the host, without a leading slash. */
  path: string
}

/** Splits a saved link into a short host label and the rest for display. */
export function describeLink(url: string): LinkDescription {
  try {
    const parsed = new URL(url)
    const host = parsed.hostname.replace(/^www\./i, '')
    const path = `${parsed.pathname}${parsed.search}${parsed.hash}`.replace(/^\/+/, '')
    return { host: host || url, path: path === '/' ? '' : path }
  } catch {
    return { host: url, path: '' }
  }
}

/** Validates a follow-up day count for cold DM links. Blank means no follow-up. */
export type FollowUpDaysResult =
  | { ok: true; days: number | undefined }
  | { ok: false }

export function parseFollowUpDays(raw: string): FollowUpDaysResult {
  const trimmed = raw.trim()
  if (trimmed === '') return { ok: true, days: undefined }
  if (!/^\d+$/.test(trimmed)) return { ok: false }
  const days = Number(trimmed)
  if (!Number.isInteger(days) || days < 1 || days > MAX_FOLLOW_UP_DAYS) return { ok: false }
  return { ok: true, days }
}

/** Local calendar date a saved link is due for follow-up, if it has a day count. */
export function followUpDateFrom(createdAt: ISODateTime, followUpDays: number | undefined): ISODate | null {
  if (!followUpDays || followUpDays < 1) return null
  const date = new Date(createdAt)
  if (Number.isNaN(date.getTime())) return null
  return toLocalDate(addDays(fromLocalDate(toLocalDate(date)), followUpDays))
}
