import { describe, expect, it } from 'vitest'
import {
  buildMonthCells,
  getColdDmFollowUps,
  groupColdDmByDate,
} from '@/lib/coldDmCalendar'
import type { SavedLink } from '@/types/domain'

function link(overrides: Partial<SavedLink>): SavedLink {
  return {
    id: 'link-1',
    kind: 'coldDm',
    url: 'https://chat.example/dm/1',
    createdAt: '2026-12-28T10:00:00.000Z',
    updatedAt: '2026-12-28T10:00:00.000Z',
    ...overrides,
  }
}

describe('getColdDmFollowUps', () => {
  it('uses only cold DM links that have follow-up days', () => {
    const items = getColdDmFollowUps([
      link({ id: 'a', followUpDays: 3 }),
      link({ id: 'b' }),
      link({ id: 'c', kind: 'jobPortal', followUpDays: 2 }),
    ])
    expect(items).toHaveLength(1)
    expect(items[0].link.id).toBe('a')
    expect(items[0].dueDate).toBe('2026-12-31')
  })

  it('leaves out follow-ups that are marked done', () => {
    const items = getColdDmFollowUps([
      link({ id: 'open', followUpDays: 3 }),
      link({ id: 'done', followUpDays: 3, followUpDone: true }),
    ])
    expect(items.map((item) => item.link.id)).toEqual(['open'])
  })
})

describe('groupColdDmByDate', () => {
  it('groups items by follow-up date', () => {
    const items = getColdDmFollowUps([
      link({ id: 'a', followUpDays: 3 }),
      link({ id: 'b', followUpDays: 3 }),
      link({ id: 'c', followUpDays: 1 }),
    ])
    const grouped = groupColdDmByDate(items)
    expect(grouped.get('2026-12-31')?.map((item) => item.link.id)).toEqual(['a', 'b'])
    expect(grouped.get('2026-12-29')?.map((item) => item.link.id)).toEqual(['c'])
  })
})

describe('buildMonthCells', () => {
  it('builds full Monday-to-Sunday weeks and marks days in the month', () => {
    const cells = buildMonthCells(2026, 11) // December 2026
    expect(cells.length % 7).toBe(0)
    expect(cells[0].date).toBe('2026-11-30')
    expect(cells[0].inMonth).toBe(false)
    expect(cells[cells.length - 1].date).toBe('2027-01-03')
    const inMonth = cells.filter((cell) => cell.inMonth)
    expect(inMonth).toHaveLength(31)
    expect(inMonth[0].date).toBe('2026-12-01')
    expect(inMonth[inMonth.length - 1].date).toBe('2026-12-31')
  })
})
