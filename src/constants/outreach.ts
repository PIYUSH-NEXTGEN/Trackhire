import type { ResponseStatus } from '@/types/domain'

/** Response statuses that mean the message was actually sent. */
export function isOutreachSentStatus(status: ResponseStatus): boolean {
  return status !== 'Not Sent'
}

/** Sent records still waiting for a reply. */
export const OUTREACH_PENDING_STATUSES: readonly ResponseStatus[] = [
  'Sent',
  'Delivered',
  'Follow-up Needed',
]

/** Statuses where no further action is expected from the user. */
export const OUTREACH_CLOSED_STATUSES: readonly ResponseStatus[] = [
  'Replied',
  'No Response',
  'Not Interested',
]
