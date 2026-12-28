import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { TrackHireDatabase } from '@/db/database'
import { createPreferencesRepository } from '@/db/repositories/preferences'

let seq = 0
let db: TrackHireDatabase

beforeEach(() => {
  seq += 1
  db = new TrackHireDatabase(`trackhire-preferences-test-${seq}`)
})

afterEach(async () => {
  await db.delete()
})

describe('preferences repository', () => {
  it('returns the fallback for missing keys and round-trips values', async () => {
    const preferences = createPreferencesRepository(db)
    expect(await preferences.get('theme', 'light')).toBe('light')
    expect(await preferences.get('theme', null)).toBeNull()

    await preferences.set('theme', 'dark')
    expect(await preferences.get('theme', 'light')).toBe('dark')

    await preferences.set('theme', 'system')
    expect(await preferences.get('theme', 'light')).toBe('system')
  })

  it('supports removing keys and reading all preferences', async () => {
    const preferences = createPreferencesRepository(db)
    await preferences.set('theme', 'dark')
    await preferences.set('lastBackupAt', '2026-12-28T10:00:00.000Z')
    expect(await preferences.getAll()).toEqual({
      theme: 'dark',
      lastBackupAt: '2026-12-28T10:00:00.000Z',
    })

    await preferences.remove('theme')
    expect(await preferences.get('theme', 'light')).toBe('light')
    expect(await preferences.getAll()).toEqual({
      lastBackupAt: '2026-12-28T10:00:00.000Z',
    })
  })
})
