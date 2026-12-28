export interface SearchCounts {
  applied: number
  outreach: number
  replied: number
  interviews: number
  rejected: number
  offers: number
}

export const SEARCH_COUNTS_STORAGE_KEY = 'trackhire.search-tally.v1'
export const MAX_SEARCH_COUNT = 999999

export const DEFAULT_SEARCH_COUNTS: SearchCounts = {
  applied: 0,
  outreach: 0,
  replied: 0,
  interviews: 0,
  rejected: 0,
  offers: 0,
}

const SEARCH_COUNT_KEYS: (keyof SearchCounts)[] = [
  'applied',
  'outreach',
  'replied',
  'interviews',
  'rejected',
  'offers',
]

export function clampSearchCount(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(MAX_SEARCH_COUNT, Math.max(0, Math.trunc(value)))
}

export function normalizeSearchCounts(value: unknown): SearchCounts {
  const record = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  const counts = { ...DEFAULT_SEARCH_COUNTS }

  for (const key of SEARCH_COUNT_KEYS) {
    const candidate = record[key]
    counts[key] = typeof candidate === 'number' ? clampSearchCount(candidate) : 0
  }

  return counts
}

export function parseSearchCounts(raw: string | null): SearchCounts {
  if (!raw) return { ...DEFAULT_SEARCH_COUNTS }

  try {
    return normalizeSearchCounts(JSON.parse(raw))
  } catch {
    return { ...DEFAULT_SEARCH_COUNTS }
  }
}

type ReadableStorage = Pick<Storage, 'getItem'>
type WritableStorage = Pick<Storage, 'setItem'>

export type SearchCountsLoadStatus = 'ok' | 'missing' | 'invalid' | 'unavailable'

export interface SearchCountsLoadResult {
  counts: SearchCounts
  status: SearchCountsLoadStatus
}

/** Reads stored counters and reports whether storage was readable. */
export function readSearchCounts(storage?: ReadableStorage): SearchCountsLoadResult {
  try {
    const target = storage ?? window.localStorage
    const raw = target.getItem(SEARCH_COUNTS_STORAGE_KEY)
    if (raw === null) return { counts: { ...DEFAULT_SEARCH_COUNTS }, status: 'missing' }
    try {
      return { counts: normalizeSearchCounts(JSON.parse(raw)), status: 'ok' }
    } catch {
      return { counts: { ...DEFAULT_SEARCH_COUNTS }, status: 'invalid' }
    }
  } catch {
    return { counts: { ...DEFAULT_SEARCH_COUNTS }, status: 'unavailable' }
  }
}

export function loadSearchCounts(storage?: ReadableStorage): SearchCounts {
  return readSearchCounts(storage).counts
}

/** Saves home counters. Returns false when browser storage rejects the write. */
export function saveSearchCounts(counts: SearchCounts, storage?: WritableStorage): boolean {
  try {
    const target = storage ?? window.localStorage
    target.setItem(SEARCH_COUNTS_STORAGE_KEY, JSON.stringify(normalizeSearchCounts(counts)))
    return true
  } catch {
    return false
  }
}
