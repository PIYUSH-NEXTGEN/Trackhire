/** Domain entities for TrackHire. See docs/DATA_MODEL.md for field semantics. */

export type ISODate = string // YYYY-MM-DD, local calendar date
export type ISODateTime = string // ISO 8601 UTC instant, e.g. 2026-12-26T10:15:00.000Z

export interface Company {
  id: string
  name: string
  website?: string
  linkedinUrl?: string
  industry?: string
  location?: string
  notes?: string
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export const APPLICATION_STATUSES = [
  'Interested',
  'Applied',
  'Under Review',
  'Assessment',
  'Interview Scheduled',
  'Interview Completed',
  'Offer Received',
  'Rejected',
  'Withdrawn',
  'Ghosted',
] as const
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number]

export const EMPLOYMENT_TYPES = [
  'Internship',
  'Full-time',
  'Part-time',
  'Contract',
  'Freelance',
  'Other',
] as const
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number]

export const WORK_ARRANGEMENTS = ['Remote', 'Hybrid', 'On-site', 'Not specified'] as const
export type WorkArrangement = (typeof WORK_ARRANGEMENTS)[number]

export const APPLICATION_SOURCES = [
  'LinkedIn',
  'Wellfound',
  'Naukri',
  'Company Website',
  'Referral',
  'Indeed',
  'Cold Outreach',
  'Other',
] as const

export interface Application {
  id: string
  companyId: string
  position: string
  jobUrl?: string
  location?: string
  workArrangement?: WorkArrangement
  employmentType?: EmploymentType
  salary?: number
  currency?: string
  applicationDate: ISODate
  source?: string
  status: ApplicationStatus
  resumeVersionId?: string
  notes?: string
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export const OUTREACH_TYPES = [
  'Cold Email',
  'LinkedIn DM',
  'Referral Request',
  'Recruiter Outreach',
  'Other',
] as const
export type OutreachType = (typeof OUTREACH_TYPES)[number]

export const RESPONSE_STATUSES = [
  'Not Sent',
  'Sent',
  'Delivered',
  'Replied',
  'No Response',
  'Follow-up Needed',
  'Not Interested',
] as const
export type ResponseStatus = (typeof RESPONSE_STATUSES)[number]

export interface Contact {
  id: string
  companyId?: string
  name: string
  designation?: string
  email?: string
  linkedinUrl?: string
  phone?: string
  notes?: string
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export interface Outreach {
  id: string
  companyId: string
  contactId?: string
  applicationId?: string
  type: OutreachType
  sentAt?: ISODate
  subject?: string
  messageNotes?: string
  responseStatus: ResponseStatus
  respondedAt?: ISODate
  followUpDate?: ISODate
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export const INTERVIEW_TYPES = [
  'Technical',
  'HR',
  'Managerial',
  'Behavioral',
  'Assessment',
  'Other',
] as const
export type InterviewType = (typeof INTERVIEW_TYPES)[number]

export interface ChecklistItem {
  id: string
  label: string
  done: boolean
}

export interface Interview {
  id: string
  applicationId: string
  round: string
  type: InterviewType
  scheduledAt: ISODateTime
  interviewer?: string
  meetingUrl?: string
  preparationNotes?: string
  questionsAsked?: string
  feedback?: string
  outcome?: string
  checklist: ChecklistItem[]
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export type FollowUpStatus = 'pending' | 'completed' | 'cancelled'

export interface FollowUp {
  id: string
  applicationId?: string
  outreachId?: string
  title: string
  dueAt: ISODate
  status: FollowUpStatus
  notes?: string
  completedAt?: ISODateTime
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export const ACTIVITY_ENTITY_TYPES = [
  'application',
  'outreach',
  'interview',
  'followUp',
  'contact',
  'company',
  'resumeVersion',
] as const
export type ActivityEntityType = (typeof ACTIVITY_ENTITY_TYPES)[number]

export interface ActivityEvent {
  id: string
  entityType: ActivityEntityType
  entityId: string
  eventType: string
  description: string
  occurredAt: ISODateTime
  metadata?: Record<string, unknown>
}

export interface ResumeVersion {
  id: string
  name: string
  description?: string
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export interface Preference {
  key: string
  value: unknown
}

export const SAVED_LINK_KINDS = ['jobPortal', 'coldDm'] as const
export type SavedLinkKind = (typeof SAVED_LINK_KINDS)[number]

/** A job portal link or a cold DM chat link saved from the Dashboard. */
export interface SavedLink {
  id: string
  kind: SavedLinkKind
  url: string
  /** Cold DM links only: follow up this many days after the link was saved. */
  followUpDays?: number
  /** Cold DM links only: true after the user marks the follow-up as done. */
  followUpDone?: boolean
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export const THEMES = ['light', 'dark', 'system'] as const
export type ThemePreference = (typeof THEMES)[number]
