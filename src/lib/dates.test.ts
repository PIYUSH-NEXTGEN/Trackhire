import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  fromLocalDate,
  isDateOnly,
  nowIso,
  toLocalDate,
  todayLocalDate,
} from '@/lib/dates'

afterEach(() => {
  vi.useRealTimers()
})

describe('local calendar dates', () => {
  it('formats and parses a local calendar date without shifting the day', () => {
    const date = new Date(2026, 11, 28, 23, 30, 0)
    expect(toLocalDate(date)).toBe('2026-12-28')

    const parsed = fromLocalDate('2026-12-28')
    expect(parsed.getFullYear()).toBe(2026)
    expect(parsed.getMonth()).toBe(11)
    expect(parsed.getDate()).toBe(28)
    expect(parsed.getHours()).toBe(0)
  })

  it('returns today based on the controlled local clock', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 0, 5, 12, 0, 0))
    expect(todayLocalDate()).toBe('2026-01-05')
  })

  it('writes ISO UTC instants for now', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-28T10:15:00.000Z'))
    expect(nowIso()).toBe('2026-12-28T10:15:00.000Z')
  })

  it('accepts real date-only strings including leap days', () => {
    expect(isDateOnly('2026-12-28')).toBe(true)
    expect(isDateOnly('2024-02-29')).toBe(true)
    expect(isDateOnly('2026-02-29')).toBe(false)
  })

  it('rejects malformed and out-of-range date-only strings', () => {
    for (const value of [
      '',
      '2026-1-1',
      '2026-13-01',
      '2026-00-10',
      '2026-12-32',
      '2026-12-28T00:00:00Z',
      'not-a-date',
    ]) {
      expect(isDateOnly(value)).toBe(false)
    }
  })
})
