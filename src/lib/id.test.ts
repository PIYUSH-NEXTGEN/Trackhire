import { describe, expect, it } from 'vitest'
import { newId } from '@/lib/id'

const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

describe('newId', () => {
  it('creates UUID v4 strings that do not collide', () => {
    const ids = new Set(Array.from({ length: 100 }, () => newId()))
    expect(ids.size).toBe(100)
    for (const id of ids) expect(id).toMatch(UUID_V4_RE)
  })

  it('falls back to getRandomValues when randomUUID is unavailable', () => {
    const cryptoObject = globalThis.crypto
    const original = Object.getOwnPropertyDescriptor(cryptoObject, 'randomUUID')
    Object.defineProperty(cryptoObject, 'randomUUID', {
      configurable: true,
      value: undefined,
    })
    try {
      expect(newId()).toMatch(UUID_V4_RE)
    } finally {
      if (original) Object.defineProperty(cryptoObject, 'randomUUID', original)
    }
  })
})
