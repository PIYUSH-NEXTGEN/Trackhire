import { describe, expect, it } from 'vitest'
import {
  buildHeatmap,
  collectHeatmapDates,
} from '@/services/analytics/activityHeatmap'
import type { Application, Interview, Outreach } from '@/types/domain'

describe('buildHeatmap', () => {
  it('creates Monday-to-Sunday weeks ending with the current week', () => {
    // 2026-12-26 is a Saturday.
    const heatmap = buildHeatmap(
      ['2026-12-26', '2026-12-26', '2026-12-20', '2026-12-27', '2026-01-01'],
      '2026-12-26',
      3,
    )
    expect(heatmap.weeks).toHaveLength(3)
    expect(heatmap.weeks[0]).toHaveLength(7)
    expect(heatmap.weeks[0][0].date).toBe('2026-12-07')
    expect(heatmap.total).toBe(3)
    expect(heatmap.maxCount).toBe(2)

    const lastWeek = heatmap.weeks[2]
    expect(lastWeek[5].date).toBe('2026-12-26')
    expect(lastWeek[5].count).toBe(2)
    expect(lastWeek[5].level).toBe(4)
    expect(lastWeek[5].inRange).toBe(true)
    // Future day in the current week is out of range and has no activity.
    expect(lastWeek[6].date).toBe('2026-12-27')
    expect(lastWeek[6].inRange).toBe(false)
    expect(lastWeek[6].count).toBe(0)

    const dec20 = heatmap.weeks[1][6]
    expect(dec20.date).toBe('2026-12-20')
    expect(dec20.count).toBe(1)
    expect(dec20.level).toBe(2)
  })

  it('handles an empty dataset', () => {
    const heatmap = buildHeatmap([], '2026-12-26', 2)
    expect(heatmap.total).toBe(0)
    expect(heatmap.maxCount).toBe(0)
    expect(heatmap.weeks.every((week) => week.every((day) => day.level === 0))).toBe(true)
  })
})

describe('collectHeatmapDates', () => {
  const baseApp: Application = {
    id: 'a1',
    companyId: 'c1',
    position: 'Dev',
    applicationDate: '2026-12-01',
    status: 'Applied',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  }
  const baseOutreach: Outreach = {
    id: 'o1',
    companyId: 'c1',
    type: 'Cold Email',
    responseStatus: 'Sent',
    sentAt: '2026-12-02',
    createdAt: '2026-12-02T10:00:00.000Z',
    updatedAt: '2026-12-02T10:00:00.000Z',
  }
  const localIso = (y: number, m: number, d: number) => new Date(y, m - 1, d, 10, 0).toISOString()
  const baseInterview: Interview = {
    id: 'i1',
    applicationId: 'a1',
    round: 'Round 1',
    type: 'Technical',
    scheduledAt: localIso(2026, 12, 20),
    checklist: [],
    createdAt: '2026-12-10T10:00:00.000Z',
    updatedAt: '2026-12-10T10:00:00.000Z',
  }

  it('collects application dates except Interested ones', () => {
    const dates = collectHeatmapDates(
      'applications',
      {
        applications: [baseApp, { ...baseApp, id: 'a2', status: 'Interested', applicationDate: '2026-12-03' }],
        outreach: [],
        interviews: [],
      },
      '2026-12-26',
    )
    expect(dates).toEqual(['2026-12-01'])
  })

  it('collects only sent outreach dates per type', () => {
    const data = {
      applications: [],
      outreach: [
        baseOutreach,
        { ...baseOutreach, id: 'o2', type: 'LinkedIn DM' as const, sentAt: '2026-12-04' },
        { ...baseOutreach, id: 'o3', responseStatus: 'Not Sent' as const, sentAt: undefined },
        { ...baseOutreach, id: 'o4', type: 'Referral Request' as const, sentAt: '2026-12-05' },
      ],
      interviews: [],
    }
    expect(collectHeatmapDates('coldEmails', data, '2026-12-26')).toEqual(['2026-12-02'])
    expect(collectHeatmapDates('coldDms', data, '2026-12-26')).toEqual(['2026-12-04'])
  })

  it('collects past and today interviews but not future ones', () => {
    const dates = collectHeatmapDates(
      'interviews',
      {
        applications: [],
        outreach: [],
        interviews: [
          baseInterview,
          { ...baseInterview, id: 'i2', scheduledAt: localIso(2026, 12, 28) },
          { ...baseInterview, id: 'i3', scheduledAt: localIso(2026, 12, 26) },
        ],
      },
      '2026-12-26',
    )
    expect(dates).toEqual(['2026-12-20', '2026-12-26'])
  })
})
