import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SEARCH_COUNTS,
  MAX_SEARCH_COUNT,
  type SearchCounts,
} from '@/features/landing/searchCounts'
import {
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  BACKUP_SCHEMA_VERSION,
  parseBackupText,
  summarizeIssues,
  validateBackupIntegrity,
  type BackupData,
} from '@/services/backup/backupSchema'
import type { SavedLink } from '@/types/domain'

const STAMP = '2026-12-20T10:00:00.000Z'

const jobLink: SavedLink = {
  id: 'link-job',
  kind: 'jobPortal',
  url: 'https://jobs.example/view/42',
  createdAt: STAMP,
  updatedAt: STAMP,
}

const dmLink: SavedLink = {
  id: 'link-dm',
  kind: 'coldDm',
  url: 'https://chat.example/dm/7',
  followUpDays: 3,
  followUpDone: true,
  createdAt: STAMP,
  updatedAt: STAMP,
}

const counts: SearchCounts = { ...DEFAULT_SEARCH_COUNTS }

function makeBackup(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: '2026-12-26T10:15:00.000Z',
    appVersion: '0.1.0',
    data: { savedLinks: [], searchCounts: counts },
    ...overrides,
  }
}

function parseObject(value: Record<string, unknown>) {
  return parseBackupText(JSON.stringify(value))
}

function expectInvalidData(value: Record<string, unknown>, issueText?: string) {
  const result = parseObject(value)
  expect(result).toMatchObject({ ok: false, code: 'INVALID_DATA' })
  if (!result.ok && issueText) {
    expect(result.issues?.some((issue) => issue.includes(issueText))).toBe(true)
  }
  return result
}

describe('backup schema validation', () => {
  it('accepts a minimal backup and fills defaults for empty data', () => {
    const result = parseObject(makeBackup({ data: {} }))
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.backup.data).toEqual({
        savedLinks: [],
        searchCounts: DEFAULT_SEARCH_COUNTS,
      })
    }
  })

  it('accepts valid cold DM follow-up fields at the boundaries', () => {
    const min = { ...dmLink, id: 'dm-min', url: 'https://chat.example/min', followUpDays: 1 }
    const max = { ...dmLink, id: 'dm-max', url: 'https://chat.example/max', followUpDays: 365 }
    const result = parseObject(
      makeBackup({
        data: {
          savedLinks: [jobLink, min, max],
          searchCounts: { ...counts, applied: 0, offers: MAX_SEARCH_COUNT },
        },
      }),
    )
    expect(result.ok).toBe(true)
  })

  it('rejects missing, null, or array data', () => {
    expectInvalidData(makeBackup({ data: undefined }), 'data')
    expectInvalidData(makeBackup({ data: null }), 'data')
    expectInvalidData(makeBackup({ data: [] }), 'data')
  })

  it('rejects unknown fields at the top, data, link, and counter levels', () => {
    expectInvalidData(makeBackup({ extraTop: true }), 'extraTop')
    expectInvalidData(
      makeBackup({ data: { savedLinks: [], searchCounts: counts, extraData: true } }),
      'extraData',
    )
    expectInvalidData(
      makeBackup({ data: { savedLinks: [{ ...jobLink, extraLink: true }] } }),
      'extraLink',
    )
    expectInvalidData(
      makeBackup({ data: { searchCounts: { ...counts, extraCounter: 1 } } }),
      'extraCounter',
    )
  })

  it('rejects impossible follow-up combinations and out-of-range values', () => {
    expectInvalidData(
      makeBackup({ data: { savedLinks: [{ ...jobLink, followUpDone: true }] } }),
      'followUpDone',
    )
    expectInvalidData(
      makeBackup({ data: { savedLinks: [{ ...jobLink, followUpDays: 3 }] } }),
      'followUpDays',
    )
    expectInvalidData(
      makeBackup({ data: { savedLinks: [{ ...dmLink, followUpDays: 0 }] } }),
      'followUpDays',
    )
    expectInvalidData(
      makeBackup({ data: { savedLinks: [{ ...dmLink, followUpDays: 366 }] } }),
      'followUpDays',
    )
    expectInvalidData(
      makeBackup({ data: { savedLinks: [{ ...dmLink, followUpDays: 2.5 }] } }),
      'followUpDays',
    )
  })

  it('rejects invalid URLs, timestamps, and blank app versions', () => {
    expectInvalidData(
      makeBackup({ data: { savedLinks: [{ ...jobLink, url: 'javascript:alert(1)' }] } }),
      'url',
    )
    expectInvalidData(
      makeBackup({ data: { savedLinks: [{ ...jobLink, url: `https://a.example/${'x'.repeat(1000)}` }] } }),
      'url',
    )
    expectInvalidData(
      makeBackup({ data: { savedLinks: [{ ...jobLink, createdAt: '2026-12-20 10:00:00' }] } }),
      'createdAt',
    )
    expectInvalidData(
      makeBackup({ data: { savedLinks: [{ ...jobLink, createdAt: '2026-02-30T10:00:00.000Z' }] } }),
      'createdAt',
    )
    expectInvalidData(
      makeBackup({ data: { savedLinks: [{ ...jobLink, updatedAt: '2026-12-20T10:00:00+02:00' }] } }),
      'updatedAt',
    )
    expectInvalidData(makeBackup({ exportedAt: '2026-12-20T24:00:00Z' }), 'exportedAt')
    expectInvalidData(makeBackup({ exportedAt: 'not-a-timestamp' }), 'exportedAt')
    expectInvalidData(makeBackup({ appVersion: '   ' }), 'appVersion')
  })

  it('normalizes valid backup link URLs and still detects duplicate links', () => {
    const normalized = parseObject(
      makeBackup({
        data: {
          savedLinks: [{ ...jobLink, url: 'HTTPS://JOBS.EXAMPLE' }],
          searchCounts: counts,
        },
      }),
    )
    expect(normalized.ok).toBe(true)
    if (normalized.ok) {
      expect(normalized.backup.data.savedLinks[0]?.url).toBe('https://jobs.example/')
    }

    const duplicate = parseObject(
      makeBackup({
        data: {
          savedLinks: [
            jobLink,
            { ...jobLink, id: 'normalized-duplicate', url: 'HTTPS://JOBS.EXAMPLE/view/42' },
          ],
          searchCounts: counts,
        },
      }),
    )
    expect(duplicate).toMatchObject({ ok: false, code: 'INVALID_REFERENCES' })
  })

  it('rejects invalid counter values and search count type mismatches', () => {
    expectInvalidData(
      makeBackup({ data: { searchCounts: { ...counts, applied: -1 } } }),
      'searchCounts.applied',
    )
    expectInvalidData(
      makeBackup({ data: { searchCounts: { ...counts, applied: MAX_SEARCH_COUNT + 1 } } }),
      'searchCounts.applied',
    )
    expectInvalidData(
      makeBackup({ data: { searchCounts: { ...counts, applied: 1.5 } } }),
      'searchCounts.applied',
    )
    expectInvalidData(
      makeBackup({ data: { searchCounts: { ...counts, applied: '7' } } }),
      'searchCounts.applied',
    )
  })

  it('rejects non-integer or unknown versions', () => {
    expect(parseObject(makeBackup({ formatVersion: 1.5 }))).toMatchObject({
      ok: false,
      code: 'UNSUPPORTED_VERSION',
    })
    expect(parseObject(makeBackup({ schemaVersion: '1' }))).toMatchObject({
      ok: false,
      code: 'UNSUPPORTED_VERSION',
    })
  })

  it('reports duplicate IDs and duplicate same-kind URLs', () => {
    const duplicateIds = parseObject(
      makeBackup({
        data: {
          savedLinks: [
            jobLink,
            { ...jobLink, url: 'https://other.example/1' },
            { ...jobLink, url: 'https://third.example/1' },
          ],
        },
      }),
    )
    expect(duplicateIds).toMatchObject({ ok: false, code: 'INVALID_REFERENCES' })
    if (!duplicateIds.ok) {
      expect(duplicateIds.issues?.filter((issue) => issue.includes('duplicate id'))).toHaveLength(1)
    }

    expect(
      parseObject(
        makeBackup({
          data: {
            savedLinks: [jobLink, { ...jobLink, id: 'second' }],
          },
        }),
      ),
    ).toMatchObject({ ok: false, code: 'INVALID_REFERENCES' })

    // The same URL is allowed in different sections.
    const sameUrlOtherKind = parseObject(
      makeBackup({
        data: {
          savedLinks: [jobLink, { ...dmLink, id: 'dm-same-url', url: jobLink.url }],
        },
      }),
    )
    expect(sameUrlOtherKind.ok).toBe(true)
  })

  it('accepts a large valid backup', () => {
    const savedLinks = Array.from({ length: 250 }, (_, index) => ({
      ...jobLink,
      id: `link-${index}`,
      url: `https://jobs.example/view/${index}`,
    }))
    const result = parseObject(makeBackup({ data: { savedLinks, searchCounts: counts } }))
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.backup.data.savedLinks).toHaveLength(250)
  })
})

describe('backup integrity helpers', () => {
  it('summarizes more than 20 issues', () => {
    const few = Array.from({ length: 20 }, (_, index) => `issue ${index}`)
    expect(summarizeIssues(few)).toEqual(few)

    const many = Array.from({ length: 23 }, (_, index) => `issue ${index}`)
    const summary = summarizeIssues(many)
    expect(summary).toHaveLength(21)
    expect(summary[20]).toBe('…and 3 more issues.')
    expect(summarizeIssues([...few, 'one more'])[20]).toBe('…and 1 more issue.')
  })

  it('returns no issues for valid unique data', () => {
    const data: BackupData = { savedLinks: [jobLink, dmLink], searchCounts: counts }
    expect(validateBackupIntegrity(data)).toEqual([])
  })
})
