import type { ISODate, Outreach } from '@/types/domain'
import {
  isOutreachSentStatus,
  OUTREACH_CLOSED_STATUSES,
  OUTREACH_PENDING_STATUSES,
} from '@/constants/outreach'

export interface OutreachSummary {
  /** Sent records with type Cold Email. */
  totalColdEmails: number
  /** Sent records with type LinkedIn DM. */
  totalLinkedInDMs: number
  /** Records with response status Replied. */
  totalReplies: number
  /** Sent records still waiting for a reply (Sent, Delivered, Follow-up Needed). */
  pendingResponses: number
  /** Sent records with a follow-up date on or before today and no closed status. */
  followUpsDue: number
  /** Number of sent records. Denominator for the response rate. */
  sentTotal: number
  /** totalReplies / sentTotal * 100, or null when nothing was sent. */
  responseRate: number | null
}

/**
 * Outreach summary used by the Outreach page. All values are derived from records.
 * Definitions are documented on each field above and must stay consistent with
 * the analytics service in Phase 3.
 */
export function summarizeOutreach(records: Outreach[], today: ISODate): OutreachSummary {
  let totalColdEmails = 0
  let totalLinkedInDMs = 0
  let totalReplies = 0
  let pendingResponses = 0
  let followUpsDue = 0
  let sentTotal = 0

  for (const record of records) {
    const sent = isOutreachSentStatus(record.responseStatus)
    if (sent) {
      sentTotal += 1
      if (record.type === 'Cold Email') totalColdEmails += 1
      if (record.type === 'LinkedIn DM') totalLinkedInDMs += 1
      if (OUTREACH_PENDING_STATUSES.includes(record.responseStatus)) pendingResponses += 1
      if (
        record.followUpDate &&
        record.followUpDate <= today &&
        !OUTREACH_CLOSED_STATUSES.includes(record.responseStatus)
      ) {
        followUpsDue += 1
      }
    }
    if (record.responseStatus === 'Replied') totalReplies += 1
  }

  return {
    totalColdEmails,
    totalLinkedInDMs,
    totalReplies,
    pendingResponses,
    followUpsDue,
    sentTotal,
    responseRate: sentTotal === 0 ? null : (totalReplies / sentTotal) * 100,
  }
}

/** Formats a rate for display; null (no denominator) becomes an em dash. */
export function formatRate(rate: number | null): string {
  if (rate === null) return '—'
  return `${rate.toFixed(rate % 1 === 0 ? 0 : 1)}%`
}
