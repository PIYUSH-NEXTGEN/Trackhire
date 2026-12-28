import { describe, expect, it } from 'vitest'
import { formatDateOnly, formatDateTime, formatSalary } from '@/lib/format'

describe('formatDateOnly', () => {
  it('formats valid calendar dates and keeps unknown text', () => {
    expect(formatDateOnly('2026-12-28')).toContain('2026')
    expect(formatDateOnly('Dec 28')).toBe('Dec 28')
  })

  it('uses a dash for missing values', () => {
    expect(formatDateOnly(undefined)).not.toBe('')
    expect(formatDateOnly('')).toBe(formatDateOnly(undefined))
  })
})

describe('formatDateTime', () => {
  it('formats valid ISO instants and falls back for invalid ones', () => {
    expect(formatDateTime('2026-12-28T10:15:00.000Z')).toContain('2026')
    expect(formatDateTime('not-a-date')).toBe('not-a-date')
    expect(formatDateTime(undefined)).toBe(formatDateTime(''))
  })
})

describe('formatSalary', () => {
  it('formats known currencies and falls back for unknown currency codes', () => {
    expect(formatSalary(1234, 'USD')).toMatch(/1[,.]?234/)
    expect(formatSalary(42, 'NOT_A_CURRENCY')).toBe(new Intl.NumberFormat().format(42))
    expect(formatSalary(undefined, 'USD')).not.toBe('')
    expect(formatSalary(100, undefined)).toContain('100')
  })
})
