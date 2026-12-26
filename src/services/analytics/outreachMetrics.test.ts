import { describe, expect, it } from 'vitest'
import { formatRate, summarizeOutreach } from '@/services/analytics/outreachMetrics'
import type { Outreach } from '@/types/domain'

function outreach(partial: Partial<Outreach>): Outreach {
  return {
    id: Math.random().toString(36),
    companyId: 'c1',
    type: 'Cold Email',
    responseStatus: 'Sent',
    sentAt: '2026-12-01',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...partial,
  }
}

describe('summarizeOutreach', () => {
  it('returns a null response rate when nothing was sent', () => {
    const summary = summarizeOutreach(
      [outreach({ responseStatus: 'Not Sent', sentAt: undefined })],
      '2026-12-20',
    )
    expect(summary.sentTotal).toBe(0)
    expect(summary.responseRate).toBeNull()
    expect(summary.totalColdEmails).toBe(0)
    expect(formatRate(summary.responseRate)).toBe('—')
  })

  it('counts sent cold emails, DMs, replies, pending, and due follow-ups', () => {
    const records = [
      outreach({ type: 'Cold Email', responseStatus: 'Sent', followUpDate: '2026-12-20' }), // due today
      outreach({ type: 'Cold Email', responseStatus: 'Replied', followUpDate: '2026-12-01' }), // closed, not due
      outreach({ type: 'LinkedIn DM', responseStatus: 'Delivered', followUpDate: '2026-12-25' }), // future
      outreach({ type: 'LinkedIn DM', responseStatus: 'Follow-up Needed', followUpDate: '2026-12-10' }), // overdue
      outreach({ type: 'LinkedIn DM', responseStatus: 'No Response', followUpDate: '2026-12-05' }), // closed
      outreach({ type: 'LinkedIn DM', responseStatus: 'Not Sent', sentAt: undefined, followUpDate: '2026-12-01' }), // not sent
    ]
    const summary = summarizeOutreach(records, '2026-12-20')
    expect(summary.sentTotal).toBe(5)
    expect(summary.totalColdEmails).toBe(2)
    expect(summary.totalLinkedInDMs).toBe(3)
    expect(summary.totalReplies).toBe(1)
    expect(summary.pendingResponses).toBe(3)
    expect(summary.followUpsDue).toBe(2)
    expect(summary.responseRate).toBe(20)
    expect(formatRate(summary.responseRate)).toBe('20%')
  })

  it('formats fractional rates with one decimal place', () => {
    expect(formatRate(33.333)).toBe('33.3%')
  })
})
