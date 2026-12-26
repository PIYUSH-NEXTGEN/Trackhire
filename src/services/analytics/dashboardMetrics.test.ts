import { describe, expect, it } from 'vitest'
import {
  computeApplicationFunnel,
  computeDashboardStats,
} from '@/services/analytics/dashboardMetrics'
import type { ActivityEvent, Application, FollowUp, Interview, Outreach } from '@/types/domain'

function app(id: string, status: Application['status']): Application {
  return {
    id,
    companyId: 'c1',
    position: `Role ${id}`,
    applicationDate: '2026-12-01',
    status,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  }
}

function outreachRecord(id: string, partial: Partial<Outreach>): Outreach {
  return {
    id,
    companyId: 'c1',
    type: 'Cold Email',
    responseStatus: 'Sent',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...partial,
  }
}

function statusEvent(applicationId: string, to: Application['status']): ActivityEvent {
  return {
    id: `e-${applicationId}-${to}`,
    entityType: 'application',
    entityId: applicationId,
    eventType: 'application.status_changed',
    description: `Changed to ${to}`,
    occurredAt: '2026-12-02T10:00:00.000Z',
    metadata: { to },
  }
}

const interview: Interview = {
  id: 'i1',
  applicationId: 'a3',
  round: 'Round 1',
  type: 'Technical',
  scheduledAt: '2026-12-20T10:00:00.000Z',
  checklist: [],
  createdAt: '2026-12-10T10:00:00.000Z',
  updatedAt: '2026-12-10T10:00:00.000Z',
}

function followUp(id: string, status: FollowUp['status']): FollowUp {
  return {
    id,
    title: 'Ping',
    dueAt: '2026-12-28',
    status,
    createdAt: '2026-12-20T10:00:00.000Z',
    updatedAt: '2026-12-20T10:00:00.000Z',
  }
}

describe('computeDashboardStats', () => {
  it('derives all statistics from records', () => {
    const applications = [
      app('a1', 'Offer Received'),
      app('a2', 'Rejected'),
      app('a3', 'Applied'),
      app('a4', 'Interested'),
      app('a5', 'Withdrawn'),
    ]
    const outreach = [
      outreachRecord('o1', { type: 'Cold Email', responseStatus: 'Sent' }),
      outreachRecord('o2', { type: 'LinkedIn DM', responseStatus: 'Replied' }),
      outreachRecord('o3', { type: 'Cold Email', responseStatus: 'Not Sent' }),
      outreachRecord('o4', { type: 'Referral Request', responseStatus: 'Delivered' }),
    ]
    const stats = computeDashboardStats({
      applications,
      outreach,
      interviews: [interview],
      followUps: [followUp('f1', 'pending'), followUp('f2', 'completed')],
    })

    expect(stats).toEqual({
      totalApplications: 5,
      totalColdEmails: 1,
      totalColdDMs: 1,
      totalOutreach: 3,
      responsesReceived: 1,
      totalInterviews: 1,
      offers: 1,
      rejections: 1,
      activeApplications: 2,
      pendingFollowUps: 1,
    })
  })

  it('returns zeros for an empty workspace', () => {
    const stats = computeDashboardStats({
      applications: [],
      outreach: [],
      interviews: [],
      followUps: [],
    })
    expect(Object.values(stats).every((value) => value === 0)).toBe(true)
  })
})

describe('computeApplicationFunnel', () => {
  it('counts applications that reached each stage, including from history', () => {
    const applications = [
      app('a1', 'Offer Received'),
      app('a2', 'Rejected'),
      app('a3', 'Applied'),
      app('a4', 'Interested'),
      app('a5', 'Withdrawn'),
    ]
    const events = [
      statusEvent('a2', 'Applied'),
      statusEvent('a2', 'Assessment'),
      statusEvent('a2', 'Interview Completed'),
      statusEvent('a2', 'Rejected'),
      statusEvent('a5', 'Assessment'),
    ]
    const funnel = computeApplicationFunnel(applications, [interview], events)
    const byKey = Object.fromEntries(funnel.map((stage) => [stage.key, stage.count]))

    expect(byKey).toEqual({
      applied: 4, // a1, a2, a3, a5 (reached Assessment)
      assessment: 3, // a1 (offer), a2 (history), a5 (history)
      interview: 3, // a1 (offer), a2 (history), a3 (interview record)
      offer: 1,
      rejected: 1,
    })
  })

  it('does not count an Interested application', () => {
    const funnel = computeApplicationFunnel([app('a1', 'Interested')], [], [])
    expect(funnel.every((stage) => stage.count === 0)).toBe(true)
  })
})
