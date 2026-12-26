import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  format,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
} from 'date-fns'
import type {
  ActivityEvent,
  Application,
  Company,
  FollowUp,
  ISODate,
  Interview,
  Outreach,
  OutreachType,
  ResumeVersion,
} from '@/types/domain'
import { fromLocalDate } from '@/lib/dates'
import { isOutreachSentStatus } from '@/constants/outreach'
import { formatRate } from '@/services/analytics/outreachMetrics'

/**
 * Metric definitions for the Analytics page. Every value is derived from records.
 *
 * Range: records dated in the selected range (start .. today, inclusive). Records dated
 * after today are excluded. "All time" starts at the earliest record and has no start limit.
 * - Applications: all application records, dated by applicationDate.
 * - Sent outreach: outreach with response status other than Not Sent, dated by sentAt.
 *   Sent outreach without a sent date is excluded because it cannot be placed in time.
 * - Replies: sent outreach with response status Replied.
 *
 * Rates:
 * - Response rate = replies / sent outreach * 100.
 * - Interview rate = applications with at least one interview record / applications * 100.
 * - Offer rate = applications that reached Offer Received (current status or status history)
 *   / applications * 100.
 * An application with several interviews counts once in the interview rate.
 */

/** Denominators below this value are flagged as small samples. */
export const SMALL_SAMPLE_THRESHOLD = 10
/** A channel needs at least this many sent messages to be called the best channel. */
export const MIN_CHANNEL_SAMPLE = 3

export type AnalyticsRangeKey = '3m' | '6m' | '12m' | 'all'

export const ANALYTICS_RANGES: { value: AnalyticsRangeKey; label: string }[] = [
  { value: '3m', label: 'Last 3 months' },
  { value: '6m', label: 'Last 6 months' },
  { value: '12m', label: 'Last 12 months' },
  { value: 'all', label: 'All time' },
]

/** First date included in the range, or null for all time. */
export function getRangeStart(range: AnalyticsRangeKey, today: ISODate): ISODate | null {
  if (range === 'all') return null
  const months = range === '3m' ? 3 : range === '6m' ? 6 : 12
  return format(addDays(subMonths(fromLocalDate(today), months), 1), 'yyyy-MM-dd')
}

function isWithinRange(date: string | undefined, rangeStart: ISODate | null, today: ISODate): boolean {
  if (!date) return false
  if (date > today) return false
  return rangeStart === null || date >= rangeStart
}

export type SeriesGranularity = 'week' | 'month'

export interface TimeSeriesPoint {
  key: string
  label: string
  /** Full period label for tooltips and accessible text. */
  title: string
  count: number
}

/**
 * Buckets are weekly when the range spans 92 days or less, otherwise monthly.
 * Weekly buckets start on Monday.
 */
export function chooseGranularity(startDate: ISODate, endDate: ISODate): SeriesGranularity {
  const days = differenceInCalendarDays(fromLocalDate(endDate), fromLocalDate(startDate))
  return days <= 92 ? 'week' : 'month'
}

function bucketKey(date: ISODate, granularity: SeriesGranularity): string {
  const value = fromLocalDate(date)
  return granularity === 'week'
    ? format(startOfWeek(value, { weekStartsOn: 1 }), 'yyyy-MM-dd')
    : format(value, 'yyyy-MM')
}

function buildBuckets(
  startDate: ISODate,
  endDate: ISODate,
  granularity: SeriesGranularity,
): { key: string; label: string; title: string }[] {
  const end = fromLocalDate(endDate)
  const buckets: { key: string; label: string; title: string }[] = []
  if (granularity === 'week') {
    let cursor = startOfWeek(fromLocalDate(startDate), { weekStartsOn: 1 })
    while (cursor <= end) {
      buckets.push({
        key: format(cursor, 'yyyy-MM-dd'),
        label: format(cursor, 'MMM d'),
        title: `Week of ${format(cursor, 'MMM d, yyyy')}`,
      })
      cursor = addDays(cursor, 7)
    }
  } else {
    let cursor = startOfMonth(fromLocalDate(startDate))
    while (cursor <= end) {
      buckets.push({
        key: format(cursor, 'yyyy-MM'),
        label: format(cursor, 'MMM'),
        title: format(cursor, 'MMMM yyyy'),
      })
      cursor = addMonths(cursor, 1)
    }
  }
  return buckets
}

/**
 * Counts dates per bucket from the range start (or earliest date for all time) to today.
 * Dates must already be filtered to the range; dates after today are ignored.
 * Returns an empty list when there are no dates.
 */
export function buildCountSeries(
  dates: ISODate[],
  rangeStart: ISODate | null,
  today: ISODate,
): TimeSeriesPoint[] {
  const inRange = dates.filter((date) => isWithinRange(date, rangeStart, today))
  if (inRange.length === 0) return []
  const earliest = [...inRange].sort()[0]
  const start = rangeStart ?? earliest
  if (start > today) return []
  const granularity = chooseGranularity(start, today)
  const buckets = buildBuckets(start, today, granularity)
  const counts = new Map<string, number>()
  for (const date of inRange) {
    const key = bucketKey(date, granularity)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return buckets.map((bucket) => ({ ...bucket, count: counts.get(bucket.key) ?? 0 }))
}

export interface OutreachSeriesPoint {
  key: string
  label: string
  title: string
  sent: number
  replies: number
  /** replies / sent * 100, or null when no messages were sent in this period. */
  rate: number | null
}

/** Response rate over time. Input must be sent outreach already filtered to the range. */
export function buildOutreachSeries(
  records: Outreach[],
  rangeStart: ISODate | null,
  today: ISODate,
): OutreachSeriesPoint[] {
  const inRange = records.filter(
    (record) => isOutreachSentStatus(record.responseStatus) && isWithinRange(record.sentAt, rangeStart, today),
  )
  if (inRange.length === 0) return []
  const earliest = inRange
    .map((record) => record.sentAt as ISODate)
    .sort()[0]
  const start = rangeStart ?? earliest
  if (start > today) return []
  const granularity = chooseGranularity(start, today)
  const buckets = buildBuckets(start, today, granularity)
  const totals = new Map<string, { sent: number; replies: number }>()
  for (const record of inRange) {
    const key = bucketKey(record.sentAt as ISODate, granularity)
    const entry = totals.get(key) ?? { sent: 0, replies: 0 }
    entry.sent += 1
    if (record.responseStatus === 'Replied') entry.replies += 1
    totals.set(key, entry)
  }
  return buckets.map((bucket) => {
    const entry = totals.get(bucket.key) ?? { sent: 0, replies: 0 }
    return {
      ...bucket,
      sent: entry.sent,
      replies: entry.replies,
      rate: entry.sent === 0 ? null : (entry.replies / entry.sent) * 100,
    }
  })
}

export interface BreakdownItem {
  label: string
  count: number
  /** Share of the total, as a percentage. Null when the total is zero. */
  share: number | null
}

/** Counts labels and sorts by count (desc), then label. */
export function buildBreakdown(labels: string[]): BreakdownItem[] {
  const counts = new Map<string, number>()
  for (const label of labels) counts.set(label, (counts.get(label) ?? 0) + 1)
  const total = labels.length
  return [...counts.entries()]
    .map(([label, count]) => ({
      label,
      count,
      share: total === 0 ? null : (count / total) * 100,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
}

/**
 * Applications by company. Keeps the top `limit` companies and groups the rest
 * into "Other companies". Shares use all applications as the total.
 */
export function buildCompanyBreakdown(
  applications: Application[],
  companies: Company[],
  limit = 8,
): BreakdownItem[] {
  const names = new Map(companies.map((company) => [company.id, company.name]))
  const labels = applications.map((application) => names.get(application.companyId) ?? 'Unknown company')
  const all = buildBreakdown(labels)
  if (all.length <= limit) return all
  const head = all.slice(0, limit)
  const restCount = all.slice(limit).reduce((sum, item) => sum + item.count, 0)
  return [
    ...head,
    {
      label: 'Other companies',
      count: restCount,
      share: applications.length === 0 ? null : (restCount / applications.length) * 100,
    },
  ]
}

export interface ChannelPerformance {
  channel: OutreachType
  sent: number
  replies: number
  /** replies / sent * 100. */
  responseRate: number | null
  smallSample: boolean
}

/** Response rate by outreach channel. Input must be sent outreach already filtered. */
export function buildChannelPerformance(records: Outreach[]): ChannelPerformance[] {
  const totals = new Map<OutreachType, { sent: number; replies: number }>()
  for (const record of records) {
    if (!isOutreachSentStatus(record.responseStatus)) continue
    const entry = totals.get(record.type) ?? { sent: 0, replies: 0 }
    entry.sent += 1
    if (record.responseStatus === 'Replied') entry.replies += 1
    totals.set(record.type, entry)
  }
  return [...totals.entries()]
    .map(([channel, entry]) => ({
      channel,
      sent: entry.sent,
      replies: entry.replies,
      responseRate: entry.sent === 0 ? null : (entry.replies / entry.sent) * 100,
      smallSample: entry.sent < SMALL_SAMPLE_THRESHOLD,
    }))
    .sort(
      (a, b) =>
        (b.responseRate ?? -1) - (a.responseRate ?? -1) ||
        b.sent - a.sent ||
        a.channel.localeCompare(b.channel),
    )
}

/**
 * Best-performing channel: highest response rate among channels with at least
 * MIN_CHANNEL_SAMPLE sent messages and at least one reply. Null when none qualify.
 */
export function findBestChannel(channels: ChannelPerformance[]): ChannelPerformance | null {
  const eligible = channels.filter(
    (channel) => channel.sent >= MIN_CHANNEL_SAMPLE && channel.replies > 0,
  )
  if (eligible.length === 0) return null
  return [...eligible].sort(
    (a, b) =>
      (b.responseRate ?? 0) - (a.responseRate ?? 0) ||
      b.sent - a.sent ||
      a.channel.localeCompare(b.channel),
  )[0]
}

export interface RateMetric {
  numerator: number
  denominator: number
  /** numerator / denominator * 100, or null when the denominator is zero. */
  rate: number | null
  /** True when the denominator is positive but below SMALL_SAMPLE_THRESHOLD. */
  smallSample: boolean
}

export function createRateMetric(numerator: number, denominator: number): RateMetric {
  return {
    numerator,
    denominator,
    rate: denominator === 0 ? null : (numerator / denominator) * 100,
    smallSample: denominator > 0 && denominator < SMALL_SAMPLE_THRESHOLD,
  }
}

function offerReachedApplicationIds(
  applications: Application[],
  statusEvents: ActivityEvent[],
): Set<string> {
  const ids = new Set<string>()
  for (const application of applications) {
    if (application.status === 'Offer Received') ids.add(application.id)
  }
  for (const event of statusEvents) {
    if (
      event.entityType === 'application' &&
      event.eventType === 'application.status_changed' &&
      event.metadata?.to === 'Offer Received'
    ) {
      ids.add(event.entityId)
    }
  }
  return ids
}

export interface ResumePerformanceRow {
  key: string
  name: string
  applications: number
  interviews: number
  offers: number
  interviewRate: number | null
  offerRate: number | null
  smallSample: boolean
}

/**
 * Resume performance. One row per resume version (even with zero applications) plus
 * a "No resume listed" row for applications without a known resume version.
 * Interviews and offers count applications, not events. Comparisons are observational.
 */
export function buildResumePerformance(
  applications: Application[],
  interviews: Interview[],
  resumeVersions: ResumeVersion[],
  statusEvents: ActivityEvent[],
): ResumePerformanceRow[] {
  const interviewedIds = new Set(interviews.map((interview) => interview.applicationId))
  const offerIds = offerReachedApplicationIds(applications, statusEvents)
  const rows: ResumePerformanceRow[] = []

  const addRow = (key: string, name: string, apps: Application[]) => {
    const interviewsCount = apps.filter((application) => interviewedIds.has(application.id)).length
    const offers = apps.filter((application) => offerIds.has(application.id)).length
    rows.push({
      key,
      name,
      applications: apps.length,
      interviews: interviewsCount,
      offers,
      interviewRate: apps.length === 0 ? null : (interviewsCount / apps.length) * 100,
      offerRate: apps.length === 0 ? null : (offers / apps.length) * 100,
      smallSample: apps.length > 0 && apps.length < SMALL_SAMPLE_THRESHOLD,
    })
  }

  for (const version of resumeVersions) {
    addRow(
      version.id,
      version.name,
      applications.filter((application) => application.resumeVersionId === version.id),
    )
  }
  const knownIds = new Set(resumeVersions.map((version) => version.id))
  const unassigned = applications.filter(
    (application) => !application.resumeVersionId || !knownIds.has(application.resumeVersionId),
  )
  if (unassigned.length > 0) addRow('unassigned', 'No resume listed', unassigned)

  return rows.sort(
    (a, b) => b.applications - a.applications || a.name.localeCompare(b.name),
  )
}

export type InsightTone = 'success' | 'warning' | 'neutral' | 'accent'

export interface Insight {
  key: string
  tone: InsightTone
  text: string
}

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`
}

/**
 * Rule-based insights. No AI, no external calls. Rules:
 * - Overdue follow-ups: pending follow-ups with dueAt before today (all records, not range).
 * - Best channel: highest reply rate among channels with at least MIN_CHANNEL_SAMPLE sent
 *   and at least one reply. If messages were sent but none got a reply, say so.
 * - Waiting for a first response: applications with status Applied or Under Review.
 * - Weekly activity: applications dated in the last 7 days vs the 7 days before.
 */
export function buildInsights(input: {
  applications: Application[]
  sentOutreach: Outreach[]
  channels: ChannelPerformance[]
  followUps: FollowUp[]
  today: ISODate
}): Insight[] {
  const { applications, sentOutreach, channels, followUps, today } = input
  const insights: Insight[] = []

  const overdue = followUps.filter(
    (followUp) => followUp.status === 'pending' && followUp.dueAt < today,
  ).length
  if (overdue > 0) {
    insights.push({
      key: 'overdue-followups',
      tone: 'warning',
      text: `${plural(overdue, 'follow-up')} ${overdue === 1 ? 'is' : 'are'} overdue.`,
    })
  }

  const totalSent = sentOutreach.length
  const replies = sentOutreach.filter((record) => record.responseStatus === 'Replied').length
  const best = findBestChannel(channels)
  if (best) {
    insights.push({
      key: 'best-channel',
      tone: 'success',
      text: `${best.channel} has the highest reply rate: ${formatRate(best.responseRate)} (${best.replies} of ${best.sent} sent).`,
    })
  } else if (totalSent > 0 && replies === 0) {
    insights.push({
      key: 'no-replies',
      tone: 'neutral',
      text: `No replies recorded for ${plural(totalSent, 'sent message')} yet.`,
    })
  }

  const awaiting = applications.filter(
    (application) => application.status === 'Applied' || application.status === 'Under Review',
  ).length
  if (awaiting > 0) {
    insights.push({
      key: 'awaiting-response',
      tone: awaiting * 2 >= applications.length ? 'warning' : 'neutral',
      text: `${awaiting} of ${plural(applications.length, 'application')} ${applications.length === 1 ? 'is' : 'are'} waiting for a first response.`,
    })
  }

  const recentStart = format(subDays(fromLocalDate(today), 6), 'yyyy-MM-dd')
  const previousStart = format(subDays(fromLocalDate(today), 13), 'yyyy-MM-dd')
  const previousEnd = format(subDays(fromLocalDate(today), 7), 'yyyy-MM-dd')
  const currentCount = applications.filter(
    (application) => application.applicationDate >= recentStart && application.applicationDate <= today,
  ).length
  const previousCount = applications.filter(
    (application) =>
      application.applicationDate >= previousStart && application.applicationDate <= previousEnd,
  ).length
  if (currentCount + previousCount > 0) {
    if (currentCount > previousCount) {
      insights.push({
        key: 'weekly-activity',
        tone: 'success',
        text: `You logged ${plural(currentCount, 'application')} in the last 7 days, up from ${previousCount} the week before.`,
      })
    } else if (currentCount < previousCount) {
      insights.push({
        key: 'weekly-activity',
        tone: 'neutral',
        text: `You logged ${plural(currentCount, 'application')} in the last 7 days, down from ${previousCount} the week before.`,
      })
    } else {
      insights.push({
        key: 'weekly-activity',
        tone: 'neutral',
        text: `Application activity is steady: ${plural(currentCount, 'application')} in each of the last two weeks.`,
      })
    }
  }

  return insights
}

export interface AnalyticsReport {
  rangeStart: ISODate | null
  applications: Application[]
  sentOutreach: Outreach[]
  conversion: {
    response: RateMetric
    interview: RateMetric
    offer: RateMetric
  }
  applicationSeries: TimeSeriesPoint[]
  outreachSeries: OutreachSeriesPoint[]
  bySource: BreakdownItem[]
  byEmploymentType: BreakdownItem[]
  byStatus: BreakdownItem[]
  byCompany: BreakdownItem[]
  channels: ChannelPerformance[]
  bestChannel: ChannelPerformance | null
  resumeRows: ResumePerformanceRow[]
  insights: Insight[]
  totals: {
    applications: number
    sentOutreach: number
    replies: number
    interviewedApplications: number
  }
}

/** Computes every analytics value shown on the Analytics page from source records. */
export function computeAnalytics(input: {
  applications: Application[]
  outreach: Outreach[]
  interviews: Interview[]
  companies: Company[]
  resumeVersions: ResumeVersion[]
  statusEvents: ActivityEvent[]
  followUps: FollowUp[]
  today: ISODate
  range: AnalyticsRangeKey
}): AnalyticsReport {
  const { interviews, companies, resumeVersions, statusEvents, followUps, today, range } = input
  const rangeStart = getRangeStart(range, today)

  const applications = input.applications.filter((application) =>
    isWithinRange(application.applicationDate, rangeStart, today),
  )
  const sentOutreach = input.outreach.filter(
    (record) =>
      isOutreachSentStatus(record.responseStatus) &&
      isWithinRange(record.sentAt, rangeStart, today),
  )

  const interviewedIds = new Set(interviews.map((interview) => interview.applicationId))
  const interviewedApplications = applications.filter((application) =>
    interviewedIds.has(application.id),
  ).length
  const offerIds = offerReachedApplicationIds(applications, statusEvents)
  const offers = applications.filter((application) => offerIds.has(application.id)).length
  const replies = sentOutreach.filter((record) => record.responseStatus === 'Replied').length

  const channels = buildChannelPerformance(sentOutreach)

  return {
    rangeStart,
    applications,
    sentOutreach,
    conversion: {
      response: createRateMetric(replies, sentOutreach.length),
      interview: createRateMetric(interviewedApplications, applications.length),
      offer: createRateMetric(offers, applications.length),
    },
    applicationSeries: buildCountSeries(
      applications.map((application) => application.applicationDate),
      rangeStart,
      today,
    ),
    outreachSeries: buildOutreachSeries(sentOutreach, rangeStart, today),
    bySource: buildBreakdown(
      applications.map((application) => application.source?.trim() || 'Not specified'),
    ),
    byEmploymentType: buildBreakdown(
      applications.map((application) => application.employmentType ?? 'Not specified'),
    ),
    byStatus: buildBreakdown(applications.map((application) => application.status)),
    byCompany: buildCompanyBreakdown(applications, companies),
    channels,
    bestChannel: findBestChannel(channels),
    resumeRows: buildResumePerformance(applications, interviews, resumeVersions, statusEvents),
    insights: buildInsights({ applications, sentOutreach, channels, followUps, today }),
    totals: {
      applications: applications.length,
      sentOutreach: sentOutreach.length,
      replies,
      interviewedApplications,
    },
  }
}
