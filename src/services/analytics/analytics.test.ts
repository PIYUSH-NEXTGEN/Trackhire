import { describe, expect, it } from 'vitest'
import {
  buildBreakdown,
  buildChannelPerformance,
  buildCompanyBreakdown,
  buildCountSeries,
  buildInsights,
  buildOutreachSeries,
  buildResumePerformance,
  chooseGranularity,
  computeAnalytics,
  createRateMetric,
  findBestChannel,
  getRangeStart,
} from '@/services/analytics/analytics'
import type {
  ActivityEvent,
  Application,
  Company,
  FollowUp,
  Interview,
  Outreach,
  ResumeVersion,
} from '@/types/domain'

const TODAY = '2026-12-26'
const STAMP = '2026-12-26T10:00:00.000Z'

function application(partial: Partial<Application> & { id: string }): Application {
  return {
    companyId: 'co1',
    position: 'Developer',
    applicationDate: '2026-12-20',
    status: 'Applied',
    createdAt: STAMP,
    updatedAt: STAMP,
    ...partial,
  }
}

function outreach(partial: Partial<Outreach> = {}): Outreach {
  return {
    id: Math.random().toString(36).slice(2),
    companyId: 'co1',
    type: 'Cold Email',
    responseStatus: 'Sent',
    sentAt: '2026-12-20',
    createdAt: STAMP,
    updatedAt: STAMP,
    ...partial,
  }
}

function interview(id: string, applicationId: string): Interview {
  return {
    id,
    applicationId,
    round: 'Round 1',
    type: 'Technical',
    scheduledAt: '2026-12-22T10:00:00.000Z',
    checklist: [],
    createdAt: STAMP,
    updatedAt: STAMP,
  }
}

function statusChanged(applicationId: string, to: string): ActivityEvent {
  return {
    id: Math.random().toString(36).slice(2),
    entityType: 'application',
    entityId: applicationId,
    eventType: 'application.status_changed',
    description: `Status changed to ${to}`,
    occurredAt: STAMP,
    metadata: { to },
  }
}

function followUp(id: string, partial: Partial<FollowUp> = {}): FollowUp {
  return {
    id,
    title: 'Follow up',
    dueAt: '2026-12-20',
    status: 'pending',
    createdAt: STAMP,
    updatedAt: STAMP,
    ...partial,
  }
}

describe('getRangeStart', () => {
  it('returns the first day of each month-based range', () => {
    expect(getRangeStart('3m', TODAY)).toBe('2026-09-27')
    expect(getRangeStart('6m', TODAY)).toBe('2026-06-27')
    expect(getRangeStart('12m', TODAY)).toBe('2025-12-27')
    expect(getRangeStart('all', TODAY)).toBeNull()
  })

  it('handles month ends and leap years', () => {
    expect(getRangeStart('3m', '2026-03-31')).toBe('2026-01-01')
    expect(getRangeStart('12m', '2028-02-29')).toBe('2027-03-01')
  })
})

describe('buildCountSeries', () => {
  it('uses weekly buckets for ranges up to 92 days and monthly buckets otherwise', () => {
    expect(chooseGranularity('2026-09-27', TODAY)).toBe('week')
    expect(chooseGranularity('2026-06-27', TODAY)).toBe('month')
  })

  it('counts only dates inside the range and not after today', () => {
    const series = buildCountSeries(
      ['2026-09-27', '2026-12-21', '2026-12-26', '2026-12-27', '2026-09-26'],
      '2026-09-27',
      TODAY,
    )
    const byKey = new Map(series.map((point) => [point.key, point.count]))
    expect(byKey.get('2026-09-21')).toBe(1) // week Mon Sep 21; Sep 26 is outside the range
    expect(byKey.get('2026-12-21')).toBe(2)
    expect(series.reduce((sum, point) => sum + point.count, 0)).toBe(3)
    expect(series.every((point) => point.key <= '2026-12-21')).toBe(true)
  })

  it('builds monthly buckets from the earliest date for all time', () => {
    const series = buildCountSeries(['2026-01-15', '2026-03-02', '2026-03-20'], null, TODAY)
    expect(series).toHaveLength(12)
    expect(series[0]).toMatchObject({ key: '2026-01', label: 'Jan', title: 'January 2026', count: 1 })
    expect(series[2]).toMatchObject({ key: '2026-03', count: 2 })
    expect(series[11]).toMatchObject({ key: '2026-12', count: 0 })
  })

  it('returns an empty series when there are no dates in the range', () => {
    expect(buildCountSeries([], '2026-09-27', TODAY)).toEqual([])
    expect(buildCountSeries(['2026-01-01'], '2026-09-27', TODAY)).toEqual([])
  })
})

describe('buildOutreachSeries', () => {
  it('counts sent messages and replies per bucket and ignores unsent or undated records', () => {
    const series = buildOutreachSeries(
      [
        outreach({ responseStatus: 'Replied', sentAt: '2026-12-21' }),
        outreach({ responseStatus: 'Sent', sentAt: '2026-12-22' }),
        outreach({ responseStatus: 'Not Sent', sentAt: undefined }),
        outreach({ responseStatus: 'Sent', sentAt: '2026-01-10' }),
        outreach({ responseStatus: 'Sent', sentAt: undefined }),
      ],
      '2026-12-20',
      TODAY,
    )
    const point = series.find((item) => item.key === '2026-12-21')
    expect(point).toMatchObject({ sent: 2, replies: 1 })
    expect(point?.rate).toBeCloseTo(50)
    expect(series.reduce((sum, item) => sum + item.sent, 0)).toBe(2)
  })

  it('leaves the rate null for buckets with no sent messages', () => {
    const series = buildOutreachSeries(
      [outreach({ responseStatus: 'Sent', sentAt: '2026-12-22' })],
      '2026-12-07',
      TODAY,
    )
    expect(series.length).toBeGreaterThan(1)
    const empty = series.find((point) => point.sent === 0)
    expect(empty?.rate).toBeNull()
  })
})

describe('buildBreakdown', () => {
  it('counts, sorts, and computes shares', () => {
    const items = buildBreakdown(['LinkedIn', 'LinkedIn', 'Referral', 'Other'])
    expect(items.map((item) => item.label)).toEqual(['LinkedIn', 'Other', 'Referral'])
    expect(items[0]).toMatchObject({ count: 2 })
    expect(items[0].share).toBeCloseTo(50)
    expect(items[1].share).toBeCloseTo(25)
  })

  it('returns an empty list for no labels', () => {
    expect(buildBreakdown([])).toEqual([])
  })
})

describe('buildCompanyBreakdown', () => {
  const companies: Company[] = [
    { id: 'co1', name: 'Acme', createdAt: STAMP, updatedAt: STAMP },
    { id: 'co2', name: 'Beta', createdAt: STAMP, updatedAt: STAMP },
    { id: 'co3', name: 'Gamma', createdAt: STAMP, updatedAt: STAMP },
  ]

  it('groups companies past the limit into Other companies and shares all applications', () => {
    const apps = [
      application({ id: 'a1', companyId: 'co1' }),
      application({ id: 'a2', companyId: 'co1' }),
      application({ id: 'a3', companyId: 'co2' }),
      application({ id: 'a4', companyId: 'co3' }),
      application({ id: 'a5', companyId: 'missing' }),
    ]
    const items = buildCompanyBreakdown(apps, companies, 2)
    expect(items.map((item) => item.label)).toEqual(['Acme', 'Beta', 'Other companies'])
    expect(items[0]).toMatchObject({ count: 2 })
    expect(items[1]).toMatchObject({ count: 1 })
    expect(items[2].count).toBe(2)
    expect(items[2].share).toBeCloseTo(40)
  })

  it('labels missing companies as Unknown company', () => {
    const items = buildCompanyBreakdown([application({ id: 'a1', companyId: 'gone' })], companies)
    expect(items).toEqual([{ label: 'Unknown company', count: 1, share: 100 }])
  })
})

describe('channel performance', () => {
  it('computes response rate by channel and ignores Not Sent records', () => {
    const channels = buildChannelPerformance([
      outreach({ type: 'LinkedIn DM', responseStatus: 'Replied' }),
      outreach({ type: 'LinkedIn DM', responseStatus: 'Sent' }),
      outreach({ type: 'LinkedIn DM', responseStatus: 'Replied' }),
      outreach({ type: 'Cold Email', responseStatus: 'Replied' }),
      outreach({ type: 'Cold Email', responseStatus: 'Sent' }),
      outreach({ type: 'Cold Email', responseStatus: 'Sent' }),
      outreach({ type: 'Cold Email', responseStatus: 'Sent' }),
      outreach({ type: 'Cold Email', responseStatus: 'Not Sent' }),
    ])
    expect(channels[0]).toMatchObject({ channel: 'LinkedIn DM', sent: 3, replies: 2, smallSample: true })
    expect(channels[0].responseRate).toBeCloseTo(66.6667)
    expect(channels[1]).toMatchObject({ channel: 'Cold Email', sent: 4, replies: 1 })
  })

  it('picks the best channel only when it has enough sent messages and a reply', () => {
    const best = findBestChannel([
      { channel: 'Cold Email', sent: 4, replies: 1, responseRate: 25, smallSample: true },
      { channel: 'LinkedIn DM', sent: 3, replies: 2, responseRate: 66.6667, smallSample: true },
      { channel: 'Referral Request', sent: 2, replies: 2, responseRate: 100, smallSample: true },
    ])
    expect(best?.channel).toBe('LinkedIn DM')

    expect(
      findBestChannel([
        { channel: 'Referral Request', sent: 2, replies: 2, responseRate: 100, smallSample: true },
        { channel: 'Cold Email', sent: 0, replies: 0, responseRate: null, smallSample: true },
      ]),
    ).toBeNull()

    expect(
      findBestChannel([
        { channel: 'Cold Email', sent: 4, replies: 0, responseRate: 0, smallSample: true },
      ]),
    ).toBeNull()
  })
})

describe('createRateMetric', () => {
  it('returns a null rate for a zero denominator and flags small samples', () => {
    expect(createRateMetric(0, 0)).toEqual({
      numerator: 0,
      denominator: 0,
      rate: null,
      smallSample: false,
    })
    const small = createRateMetric(1, 4)
    expect(small.rate).toBe(25)
    expect(small.smallSample).toBe(true)
    expect(createRateMetric(2, 10).smallSample).toBe(false)
  })
})

describe('buildResumePerformance', () => {
  const resumes: ResumeVersion[] = [
    { id: 'r1', name: 'Backend', createdAt: STAMP, updatedAt: STAMP },
    { id: 'r2', name: 'Frontend', createdAt: STAMP, updatedAt: STAMP },
    { id: 'r3', name: 'Unused', createdAt: STAMP, updatedAt: STAMP },
  ]

  it('builds one row per resume version plus unassigned applications', () => {
    const apps = [
      application({ id: 'a1', resumeVersionId: 'r1' }),
      application({ id: 'a2', resumeVersionId: 'r1' }),
      application({ id: 'a3', resumeVersionId: 'r2' }),
      application({ id: 'a4' }),
    ]
    const rows = buildResumePerformance(
      apps,
      [interview('i1', 'a1'), interview('i2', 'a1'), interview('i3', 'a3')],
      resumes,
      [statusChanged('a2', 'Offer Received')],
    )
    const byName = new Map(rows.map((row) => [row.name, row]))
    expect(byName.get('Backend')).toMatchObject({
      applications: 2,
      interviews: 1,
      offers: 1,
      smallSample: true,
    })
    expect(byName.get('Backend')?.interviewRate).toBe(50)
    expect(byName.get('Backend')?.offerRate).toBe(50)
    expect(byName.get('Frontend')).toMatchObject({ applications: 1, interviews: 1, offers: 0 })
    expect(byName.get('Frontend')?.interviewRate).toBe(100)
    expect(byName.get('Unused')).toMatchObject({
      applications: 0,
      interviewRate: null,
      offerRate: null,
      smallSample: false,
    })
    expect(byName.get('No resume listed')).toMatchObject({ applications: 1 })
  })
})

describe('buildInsights', () => {
  it('reports overdue follow-ups, best channel, awaiting response, and weekly change', () => {
    const apps = [
      application({ id: 'a1', status: 'Applied', applicationDate: '2026-12-20' }),
      application({ id: 'a2', status: 'Rejected', applicationDate: '2026-12-10' }),
      application({ id: 'a3', status: 'Offer Received', applicationDate: '2026-12-01' }),
      application({ id: 'a4', status: 'Withdrawn', applicationDate: '2026-11-15' }),
    ]
    const sent = [
      outreach({ type: 'Cold Email', responseStatus: 'Replied', sentAt: '2026-12-20' }),
      outreach({ type: 'Cold Email', responseStatus: 'Replied', sentAt: '2026-12-21' }),
      outreach({ type: 'Cold Email', responseStatus: 'Sent', sentAt: '2026-12-22' }),
      outreach({ type: 'LinkedIn DM', responseStatus: 'Sent', sentAt: '2026-12-23' }),
    ]
    const followUps = [
      followUp('f1', { dueAt: '2026-12-20' }),
      followUp('f2', { dueAt: '2026-12-30' }),
      followUp('f3', { dueAt: '2026-12-20', status: 'completed' }),
    ]
    const insights = buildInsights({
      applications: apps,
      sentOutreach: sent,
      channels: buildChannelPerformance(sent),
      followUps,
      today: TODAY,
    })
    const byKey = new Map(insights.map((insight) => [insight.key, insight]))
    expect(byKey.get('overdue-followups')).toMatchObject({
      tone: 'warning',
      text: '1 follow-up is overdue.',
    })
    expect(byKey.get('best-channel')).toMatchObject({
      tone: 'success',
      text: 'Cold Email has the highest reply rate: 66.7% (2 of 3 sent).',
    })
    expect(byKey.get('awaiting-response')).toMatchObject({
      tone: 'neutral',
      text: '1 of 4 applications are waiting for a first response.',
    })
    expect(byKey.get('weekly-activity')).toMatchObject({
      tone: 'success',
      text: 'You logged 1 application in the last 7 days, up from 0 the week before.',
    })
  })

  it('reports when sent messages have no replies and handles steady weeks', () => {
    const apps = [application({ id: 'a1', applicationDate: '2026-12-20' })]
    const sent = [outreach({ responseStatus: 'Sent', sentAt: '2026-12-20' })]
    const insights = buildInsights({
      applications: apps,
      sentOutreach: sent,
      channels: buildChannelPerformance(sent),
      followUps: [],
      today: TODAY,
    })
    expect(insights.map((insight) => insight.key)).toContain('no-replies')
    expect(insights.map((insight) => insight.key)).not.toContain('best-channel')
  })
})

describe('computeAnalytics', () => {
  const companies: Company[] = [
    { id: 'co1', name: 'Acme', createdAt: STAMP, updatedAt: STAMP },
    { id: 'co2', name: 'Beta', createdAt: STAMP, updatedAt: STAMP },
  ]
  const resumeVersions: ResumeVersion[] = [
    { id: 'r1', name: 'Backend', createdAt: STAMP, updatedAt: STAMP },
    { id: 'r2', name: 'Frontend', createdAt: STAMP, updatedAt: STAMP },
    { id: 'r3', name: 'Unused', createdAt: STAMP, updatedAt: STAMP },
  ]
  const applications: Application[] = [
    application({
      id: 'a1',
      status: 'Applied',
      applicationDate: '2026-12-20',
      source: 'LinkedIn',
      employmentType: 'Full-time',
      companyId: 'co1',
      resumeVersionId: 'r1',
    }),
    application({
      id: 'a2',
      status: 'Rejected',
      applicationDate: '2026-12-10',
      source: 'Referral',
      companyId: 'co1',
      resumeVersionId: 'r1',
    }),
    application({
      id: 'a3',
      status: 'Offer Received',
      applicationDate: '2026-12-01',
      source: 'LinkedIn',
      employmentType: 'Internship',
      companyId: 'co2',
      resumeVersionId: 'r2',
    }),
    application({
      id: 'a4',
      status: 'Applied',
      applicationDate: '2026-01-05',
      companyId: 'co2',
    }),
    application({
      id: 'a5',
      status: 'Withdrawn',
      applicationDate: '2026-11-15',
      companyId: 'co1',
    }),
  ]
  const interviews = [interview('i1', 'a1'), interview('i2', 'a1'), interview('i3', 'a3')]
  const outreachRecords = [
    outreach({ type: 'Cold Email', responseStatus: 'Replied', sentAt: '2026-12-20' }),
    outreach({ type: 'Cold Email', responseStatus: 'Replied', sentAt: '2026-12-21' }),
    outreach({ type: 'Cold Email', responseStatus: 'Sent', sentAt: '2026-12-22' }),
    outreach({ type: 'LinkedIn DM', responseStatus: 'Sent', sentAt: '2026-12-23' }),
    outreach({ type: 'LinkedIn DM', responseStatus: 'Not Sent', sentAt: undefined }),
    outreach({ type: 'LinkedIn DM', responseStatus: 'Sent', sentAt: '2026-01-10' }),
  ]
  const statusEvents = [
    statusChanged('a5', 'Offer Received'),
    statusChanged('a4', 'Offer Received'), // outside the 3-month range
    {
      id: 'e1',
      entityType: 'outreach',
      entityId: 'o1',
      eventType: 'application.status_changed',
      description: 'ignored',
      occurredAt: STAMP,
      metadata: { to: 'Offer Received' },
    } satisfies ActivityEvent,
  ]
  const followUps = [followUp('f1', { dueAt: '2026-12-20' })]

  const baseInput = {
    applications,
    outreach: outreachRecords,
    interviews,
    companies,
    resumeVersions,
    statusEvents,
    followUps,
    today: TODAY,
  }

  it('uses consistent denominators inside the selected range', () => {
    const report = computeAnalytics({ ...baseInput, range: '3m' })
    expect(report.rangeStart).toBe('2026-09-27')
    expect(report.totals).toEqual({
      applications: 4,
      sentOutreach: 4,
      replies: 2,
      interviewedApplications: 2,
    })
    expect(report.conversion.response).toMatchObject({
      numerator: 2,
      denominator: 4,
      smallSample: true,
    })
    expect(report.conversion.response.rate).toBe(50)
    expect(report.conversion.interview.rate).toBe(50)
    expect(report.conversion.offer.rate).toBe(50)

    expect(report.bySource.map((item) => [item.label, item.count])).toEqual([
      ['LinkedIn', 2],
      ['Not specified', 1],
      ['Referral', 1],
    ])
    expect(report.byEmploymentType.map((item) => [item.label, item.count])).toEqual([
      ['Not specified', 2],
      ['Full-time', 1],
      ['Internship', 1],
    ])
    expect(report.byStatus).toHaveLength(4)
    expect(report.byCompany.map((item) => [item.label, item.count])).toEqual([
      ['Acme', 3],
      ['Beta', 1],
    ])
    expect(report.channels.map((channel) => channel.channel)).toEqual(['Cold Email', 'LinkedIn DM'])
    expect(report.bestChannel?.channel).toBe('Cold Email')

    const resumeNames = report.resumeRows.map((row) => row.name)
    expect(resumeNames).toContain('Backend')
    expect(resumeNames).toContain('Frontend')
    expect(resumeNames).toContain('Unused')
    expect(resumeNames).toContain('No resume listed')

    expect(report.insights.map((insight) => insight.key)).toEqual([
      'overdue-followups',
      'best-channel',
      'awaiting-response',
      'weekly-activity',
    ])
  })

  it('includes older records for all time and recalculates the same denominators', () => {
    const report = computeAnalytics({ ...baseInput, range: 'all' })
    expect(report.rangeStart).toBeNull()
    expect(report.totals).toEqual({
      applications: 5,
      sentOutreach: 5,
      replies: 2,
      interviewedApplications: 2,
    })
    expect(report.conversion.response.rate).toBe(40)
    expect(report.conversion.interview.rate).toBe(40)
    expect(report.conversion.offer.rate).toBe(60)
  })

  it('returns empty metrics and null rates when there are no records', () => {
    const report = computeAnalytics({
      applications: [],
      outreach: [],
      interviews: [],
      companies: [],
      resumeVersions: [],
      statusEvents: [],
      followUps: [],
      today: TODAY,
      range: '3m',
    })
    expect(report.conversion.response.rate).toBeNull()
    expect(report.conversion.interview.rate).toBeNull()
    expect(report.conversion.offer.rate).toBeNull()
    expect(report.applicationSeries).toEqual([])
    expect(report.outreachSeries).toEqual([])
    expect(report.bySource).toEqual([])
    expect(report.channels).toEqual([])
    expect(report.bestChannel).toBeNull()
    expect(report.resumeRows).toEqual([])
    expect(report.insights).toEqual([])
  })
})
