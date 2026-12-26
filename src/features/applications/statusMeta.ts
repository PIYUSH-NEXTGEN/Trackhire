import type { Tone } from '@/components/ui/Badge'
import type { ApplicationStatus, FollowUpStatus, ResponseStatus } from '@/types/domain'

export const STATUS_TONES: Record<ApplicationStatus, Tone> = {
  Interested: 'neutral',
  Applied: 'accent',
  'Under Review': 'accent',
  Assessment: 'warning',
  'Interview Scheduled': 'warning',
  'Interview Completed': 'accent',
  'Offer Received': 'success',
  Rejected: 'danger',
  Withdrawn: 'neutral',
  Ghosted: 'neutral',
}

export const RESPONSE_STATUS_TONES: Record<ResponseStatus, Tone> = {
  'Not Sent': 'neutral',
  Sent: 'accent',
  Delivered: 'accent',
  Replied: 'success',
  'No Response': 'neutral',
  'Follow-up Needed': 'warning',
  'Not Interested': 'danger',
}

export const FOLLOW_UP_STATUS_TONES: Record<FollowUpStatus, Tone> = {
  pending: 'warning',
  completed: 'success',
  cancelled: 'neutral',
}
