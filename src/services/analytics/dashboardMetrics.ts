import type {
  ActivityEvent,
  Application,
  ApplicationStatus,
  FollowUp,
  Interview,
  Outreach,
} from '@/types/domain'
import { isOutreachSentStatus } from '@/constants/outreach'

/** Statuses where an application is no longer active. */
const FINAL_STATUSES: ReadonlySet<ApplicationStatus> = new Set([
  'Offer Received',
  'Rejected',
  'Withdrawn',
  'Ghosted',
])

const INTERVIEW_STATUSES: readonly ApplicationStatus[] = [
  'Interview Scheduled',
  'Interview Completed',
  'Offer Received',
]

const ASSESSMENT_STATUSES: readonly ApplicationStatus[] = ['Assessment', ...INTERVIEW_STATUSES]

const APPLIED_STATUSES: readonly ApplicationStatus[] = [
  'Applied',
  'Under Review',
  ...ASSESSMENT_STATUSES,
  'Rejected',
  'Ghosted',
]

export interface DashboardStats {
  /** All application records. */
  totalApplications: number
  /** Sent outreach records with type Cold Email. */
  totalColdEmails: number
  /** Sent outreach records with type LinkedIn DM. */
  totalColdDMs: number
  /** All sent outreach records (any type). */
  totalOutreach: number
  /** Sent outreach records with response status Replied. */
  responsesReceived: number
  /** All interview records. */
  totalInterviews: number
  /** Applications whose current status is Offer Received. */
  offers: number
  /** Applications whose current status is Rejected. */
  rejections: number
  /** Applications not in Offer Received, Rejected, Withdrawn, or Ghosted. */
  activeApplications: number
  /** Follow-up records with status pending. */
  pendingFollowUps: number
}

/**
 * Dashboard statistics. Every value is derived from records; no stored counters.
 * Definitions are documented on DashboardStats and must stay consistent with analytics.
 */
export function computeDashboardStats(input: {
  applications: Application[]
  outreach: Outreach[]
  interviews: Interview[]
  followUps: FollowUp[]
}): DashboardStats {
  const { applications, outreach, interviews, followUps } = input

  let totalColdEmails = 0
  let totalColdDMs = 0
  let totalOutreach = 0
  let responsesReceived = 0
  for (const record of outreach) {
    if (!isOutreachSentStatus(record.responseStatus)) continue
    totalOutreach += 1
    if (record.type === 'Cold Email') totalColdEmails += 1
    if (record.type === 'LinkedIn DM') totalColdDMs += 1
    if (record.responseStatus === 'Replied') responsesReceived += 1
  }

  let offers = 0
  let rejections = 0
  let activeApplications = 0
  for (const application of applications) {
    if (application.status === 'Offer Received') offers += 1
    if (application.status === 'Rejected') rejections += 1
    if (!FINAL_STATUSES.has(application.status)) activeApplications += 1
  }

  return {
    totalApplications: applications.length,
    totalColdEmails,
    totalColdDMs,
    totalOutreach,
    responsesReceived,
    totalInterviews: interviews.length,
    offers,
    rejections,
    activeApplications,
    pendingFollowUps: followUps.filter((followUp) => followUp.status === 'pending').length,
  }
}

export interface FunnelStage {
  key: 'applied' | 'assessment' | 'interview' | 'offer' | 'rejected'
  label: string
  /** Applications that reached this stage now or earlier (from status history). */
  count: number
}

/**
 * Application funnel: Applied -> Assessment -> Interview -> Offer / Rejected.
 * An application counts for a stage if its current status is that stage or a later
 * stage, a status history event shows it reached the stage, or (for Interview)
 * an interview record exists for it.
 */
export function computeApplicationFunnel(
  applications: Application[],
  interviews: Interview[],
  events: ActivityEvent[],
): FunnelStage[] {
  const reachedByApplication = new Map<string, Set<ApplicationStatus>>()
  const add = (applicationId: string, status: ApplicationStatus) => {
    let set = reachedByApplication.get(applicationId)
    if (!set) {
      set = new Set()
      reachedByApplication.set(applicationId, set)
    }
    set.add(status)
  }

  for (const event of events) {
    if (event.entityType !== 'application' || event.eventType !== 'application.status_changed') {
      continue
    }
    const to = event.metadata?.to
    if (typeof to === 'string') add(event.entityId, to as ApplicationStatus)
  }
  for (const application of applications) {
    add(application.id, application.status)
  }

  const interviewApplicationIds = new Set(interviews.map((interview) => interview.applicationId))
  const matches = (applicationId: string, statuses: readonly ApplicationStatus[]) => {
    const reached = reachedByApplication.get(applicationId)
    return Boolean(reached) && statuses.some((status) => reached?.has(status))
  }

  let applied = 0
  let assessment = 0
  let interview = 0
  let offer = 0
  let rejected = 0
  for (const application of applications) {
    if (matches(application.id, APPLIED_STATUSES)) applied += 1
    if (matches(application.id, ASSESSMENT_STATUSES)) assessment += 1
    if (interviewApplicationIds.has(application.id) || matches(application.id, INTERVIEW_STATUSES)) {
      interview += 1
    }
    if (matches(application.id, ['Offer Received'])) offer += 1
    if (matches(application.id, ['Rejected'])) rejected += 1
  }

  return [
    { key: 'applied', label: 'Applied', count: applied },
    { key: 'assessment', label: 'Assessment', count: assessment },
    { key: 'interview', label: 'Interview', count: interview },
    { key: 'offer', label: 'Offer', count: offer },
    { key: 'rejected', label: 'Rejected', count: rejected },
  ]
}
