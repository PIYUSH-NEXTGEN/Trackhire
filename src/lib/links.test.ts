import { describe, expect, it } from 'vitest'
import {
  describeLink,
  followUpDateFrom,
  normalizeLinkUrl,
  parseFollowUpDays,
} from '@/lib/links'

describe('normalizeLinkUrl', () => {
  it('keeps http and https links and adds https when the scheme is missing', () => {
    expect(normalizeLinkUrl('https://linkedin.com/jobs/view/123')).toBe(
      'https://linkedin.com/jobs/view/123',
    )
    expect(normalizeLinkUrl('http://jobs.example/42')).toBe('http://jobs.example/42')
    expect(normalizeLinkUrl('  www.linkedin.com/jobs/view/123  ')).toBe(
      'https://www.linkedin.com/jobs/view/123',
    )
  })

  it('rejects blank text, other schemes, and links without a domain', () => {
    expect(normalizeLinkUrl('')).toBeNull()
    expect(normalizeLinkUrl('   ')).toBeNull()
    expect(normalizeLinkUrl('javascript:alert(1)')).toBeNull()
    expect(normalizeLinkUrl('ftp://files.example/a')).toBeNull()
    expect(normalizeLinkUrl('hello')).toBeNull()
    expect(normalizeLinkUrl('https://has space.example/a')).toBeNull()
  })
})

describe('describeLink', () => {
  it('splits a link into a host label and a path', () => {
    expect(describeLink('https://www.linkedin.com/jobs/view/123?ref=x')).toEqual({
      host: 'linkedin.com',
      path: 'jobs/view/123?ref=x',
    })
    expect(describeLink('https://jobs.example/')).toEqual({
      host: 'jobs.example',
      path: '',
    })
    expect(describeLink('not a url')).toEqual({ host: 'not a url', path: '' })
  })
})

describe('parseFollowUpDays', () => {
  it('accepts blank, whole numbers from 1 to 365', () => {
    expect(parseFollowUpDays('')).toEqual({ ok: true, days: undefined })
    expect(parseFollowUpDays(' 3 ')).toEqual({ ok: true, days: 3 })
    expect(parseFollowUpDays('365')).toEqual({ ok: true, days: 365 })
  })

  it('rejects zero, out-of-range values, decimals, and text', () => {
    for (const value of ['0', '366', '-2', '2.5', 'abc', '1e2']) {
      expect(parseFollowUpDays(value)).toEqual({ ok: false })
    }
  })
})

describe('followUpDateFrom', () => {
  it('adds days to the local creation date', () => {
    const created = new Date(2026, 11, 28, 12, 0, 0).toISOString()
    expect(followUpDateFrom(created, 3)).toBe('2026-12-31')
    expect(followUpDateFrom(created, undefined)).toBeNull()
    expect(followUpDateFrom(created, 0)).toBeNull()
  })
})
