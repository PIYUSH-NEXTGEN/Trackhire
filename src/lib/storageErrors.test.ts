import { describe, expect, it } from 'vitest'
import { isQuotaExceededError, storageErrorMessage } from '@/lib/storageErrors'

describe('storage errors', () => {
  it('recognizes quota errors by name, inner name, or message', () => {
    expect(isQuotaExceededError(Object.assign(new Error('full'), { name: 'QuotaExceededError' }))).toBe(true)
    expect(isQuotaExceededError({ inner: { name: 'NS_ERROR_DOM_QUOTA_REACHED' } })).toBe(true)
    expect(isQuotaExceededError(new Error('storage quota reached'))).toBe(true)
  })

  it('does not treat unrelated values as quota errors', () => {
    for (const value of [null, undefined, 'quota', 42, new Error('blocked')]) {
      expect(isQuotaExceededError(value)).toBe(false)
    }
  })

  it('returns a clear quota message and keeps the fallback for other errors', () => {
    const quota = Object.assign(new Error('full'), { name: 'QuotaExceededError' })
    expect(storageErrorMessage(quota, 'fallback')).toMatch(/browser storage is full/i)
    expect(storageErrorMessage(new Error('blocked'), 'Could not save.')).toBe('Could not save.')
  })
})
