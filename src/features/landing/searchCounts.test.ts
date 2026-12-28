import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SEARCH_COUNTS,
  MAX_SEARCH_COUNT,
  parseSearchCounts,
  readSearchCounts,
  saveSearchCounts,
  SEARCH_COUNTS_STORAGE_KEY,
  loadSearchCounts,
  clampSearchCount,
} from '@/features/landing/searchCounts'

describe('search counts', () => {
  it('clamps values to a non-negative integer within the maximum', () => {
    expect(clampSearchCount(12.9)).toBe(12)
    expect(clampSearchCount(-4)).toBe(0)
    expect(clampSearchCount(MAX_SEARCH_COUNT + 100)).toBe(MAX_SEARCH_COUNT)
    expect(clampSearchCount(Number.NaN)).toBe(0)
    expect(clampSearchCount(Number.POSITIVE_INFINITY)).toBe(0)
  })

  it('returns defaults for missing or malformed stored values', () => {
    expect(parseSearchCounts(null)).toEqual(DEFAULT_SEARCH_COUNTS)
    expect(parseSearchCounts('not json')).toEqual(DEFAULT_SEARCH_COUNTS)
    expect(parseSearchCounts('[]')).toEqual(DEFAULT_SEARCH_COUNTS)
  })

  it('normalizes partial and invalid values', () => {
    const counts = parseSearchCounts(
      JSON.stringify({
        applied: 18.7,
        outreach: -3,
        replied: '4',
        interviews: 2,
        rejected: MAX_SEARCH_COUNT + 5,
      }),
    )

    expect(counts).toEqual({
      applied: 18,
      outreach: 0,
      replied: 0,
      interviews: 2,
      rejected: MAX_SEARCH_COUNT,
      offers: 0,
    })
  })

  it('loads and saves through storage safely', () => {
    const values = new Map<string, string>()
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        values.set(key, value)
      },
    }

    expect(saveSearchCounts({ ...DEFAULT_SEARCH_COUNTS, applied: 7, offers: 1 }, storage)).toBe(true)
    expect(values.has(SEARCH_COUNTS_STORAGE_KEY)).toBe(true)
    expect(loadSearchCounts(storage)).toEqual({
      ...DEFAULT_SEARCH_COUNTS,
      applied: 7,
      offers: 1,
    })
  })

  it('falls back to defaults when storage throws', () => {
    const storage = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }

    expect(loadSearchCounts(storage)).toEqual(DEFAULT_SEARCH_COUNTS)
    expect(readSearchCounts(storage)).toEqual({
      counts: DEFAULT_SEARCH_COUNTS,
      status: 'unavailable',
    })
    expect(saveSearchCounts(DEFAULT_SEARCH_COUNTS, storage)).toBe(false)
  })

  it('reports missing and malformed stored values without throwing', () => {
    expect(
      readSearchCounts({
        getItem: () => null,
      }),
    ).toEqual({ counts: DEFAULT_SEARCH_COUNTS, status: 'missing' })
    expect(
      readSearchCounts({
        getItem: () => '{not json',
      }),
    ).toEqual({ counts: DEFAULT_SEARCH_COUNTS, status: 'invalid' })
  })
})
