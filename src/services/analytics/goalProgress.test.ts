import { describe, expect, it } from 'vitest'
import {
  computeActivityStreak,
  computeGoalProgress,
  countGoalActivity,
  goalPeriodRange,
} from '@/services/analytics/goalProgress'
import type { Application, Goal, Outreach } from '@/types/domain'

function app(id: string, applicationDate: string, status: Application['status'] = 'Applied'): Application {
  return {
    id,
    companyId: 'c1',
    position: `Role ${id}`,
    applicationDate,
    status,
    createdAt: `${applicationDate}T10:00:00.000Z`,
    updatedAt: `${applicationDate}T10:00:00.000Z`,
  }
}

function outreach(id: string, partial: Partial<Outreach>): Outreach {
  return {
    id,
    companyId: 'c1',
    type: 'Cold Email',
    responseStatus: 'Sent',
    sentAt: '2026-12-26',
    createdAt: '2026-12-26T10:00:00.000Z',
    updatedAt: '2026-12-26T10:00:00.000Z',
    ...partial,
  }
}

function goal(partial: Partial<Goal>): Goal {
  return {
    id: 'g1',
    activityType: 'application',
    target: 5,
    period: 'daily',
    enabled: true,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...partial,
  }
}

describe('goalPeriodRange', () => {
  it('returns today for daily goals and Monday-to-today for weekly goals', () => {
    // 2026-12-26 is a Saturday.
    expect(goalPeriodRange('daily', '2026-12-26')).toEqual({ start: '2026-12-26', end: '2026-12-26' })
    expect(goalPeriodRange('weekly', '2026-12-26')).toEqual({ start: '2026-12-21', end: '2026-12-26' })
  })
})

describe('countGoalActivity', () => {
  const data = {
    applications: [
      app('a1', '2026-12-26'),
      app('a2', '2026-12-26', 'Interested'),
      app('a3', '2026-12-21'),
      app('a4', '2026-12-20'),
    ],
    outreach: [
      outreach('o1', { type: 'Cold Email', sentAt: '2026-12-26' }),
      outreach('o2', { type: 'LinkedIn DM', sentAt: '2026-12-26' }),
      outreach('o3', { type: 'Cold Email', responseStatus: 'Not Sent', sentAt: undefined }),
      outreach('o4', { type: 'Cold Email', sentAt: '2026-12-21' }),
      outreach('o5', { type: 'Cold Email', sentAt: '2026-12-20' }),
    ],
  }

  it('counts applications excluding Interested, inside the range', () => {
    expect(countGoalActivity('application', data, '2026-12-21', '2026-12-26')).toBe(2)
    expect(countGoalActivity('application', data, '2026-12-26', '2026-12-26')).toBe(1)
  })

  it('counts sent outreach by type and overall', () => {
    expect(countGoalActivity('cold_email', data, '2026-12-21', '2026-12-26')).toBe(2)
    expect(countGoalActivity('linkedin_dm', data, '2026-12-21', '2026-12-26')).toBe(1)
    expect(countGoalActivity('outreach', data, '2026-12-21', '2026-12-26')).toBe(3)
  })
})

describe('computeActivityStreak', () => {
  it('counts consecutive active days ending today', () => {
    const data = {
      applications: [app('a1', '2026-12-26'), app('a2', '2026-12-25'), app('a3', '2026-12-23')],
      outreach: [outreach('o1', { sentAt: '2026-12-24' })],
    }
    expect(computeActivityStreak(data, '2026-12-26')).toBe(4)
  })

  it('counts from yesterday when today has no activity yet', () => {
    const data = {
      applications: [app('a1', '2026-12-25'), app('a2', '2026-12-24')],
      outreach: [],
    }
    expect(computeActivityStreak(data, '2026-12-26')).toBe(2)
  })

  it('returns zero when neither today nor yesterday has activity', () => {
    const data = { applications: [app('a1', '2026-12-24')], outreach: [] }
    expect(computeActivityStreak(data, '2026-12-26')).toBe(0)
    expect(computeActivityStreak({ applications: [], outreach: [] }, '2026-12-26')).toBe(0)
  })
})

describe('computeGoalProgress', () => {
  it('computes counts and caps percent at 100', () => {
    const data = {
      applications: [app('a1', '2026-12-26'), app('a2', '2026-12-26')],
      outreach: [outreach('o1', { type: 'LinkedIn DM', sentAt: '2026-12-26' })],
    }
    const progress = computeGoalProgress(
      [
        goal({ id: 'g1', activityType: 'application', target: 2, period: 'daily' }),
        goal({ id: 'g2', activityType: 'linkedin_dm', target: 3, period: 'weekly' }),
        goal({ id: 'g3', activityType: 'cold_email', target: 1, period: 'daily' }),
      ],
      data,
      '2026-12-26',
    )
    expect(progress[0]).toMatchObject({ count: 2, percent: 100, completed: true })
    expect(progress[1]).toMatchObject({ count: 1, percent: 33, completed: false })
    expect(progress[2]).toMatchObject({ count: 0, percent: 0, completed: false })
  })
})
