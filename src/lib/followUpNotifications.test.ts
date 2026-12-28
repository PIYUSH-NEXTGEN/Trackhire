import { describe, expect, it } from 'vitest'
import {
  buildFollowUpNotification,
  LAST_NOTIFIED_STORAGE_KEY,
  loadFollowUpNotificationsEnabled,
  loadLastNotifiedDate,
  NOTIFICATIONS_ENABLED_STORAGE_KEY,
  saveFollowUpNotificationsEnabled,
  saveLastNotifiedDate,
} from '@/lib/followUpNotifications'

function memoryStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value)
    },
  }
}

describe('follow-up notification settings', () => {
  it('defaults reminders to off and saves on/off', () => {
    const storage = memoryStorage()
    expect(loadFollowUpNotificationsEnabled(storage)).toBe(false)

    saveFollowUpNotificationsEnabled(true, storage)
    expect(storage.getItem(NOTIFICATIONS_ENABLED_STORAGE_KEY)).toBe('on')
    expect(loadFollowUpNotificationsEnabled(storage)).toBe(true)

    saveFollowUpNotificationsEnabled(false, storage)
    expect(loadFollowUpNotificationsEnabled(storage)).toBe(false)
  })

  it('saves the last notified date', () => {
    const storage = memoryStorage()
    expect(loadLastNotifiedDate(storage)).toBeNull()

    saveLastNotifiedDate('2026-12-28', storage)
    expect(storage.getItem(LAST_NOTIFIED_STORAGE_KEY)).toBe('2026-12-28')
    expect(loadLastNotifiedDate(storage)).toBe('2026-12-28')
  })
})

describe('follow-up notification content', () => {
  it('uses a single host name when one chat is due', () => {
    const content = buildFollowUpNotification(['linkedin.com'])
    expect(content.title).toBe('Cold DM follow-up due today')
    expect(content.body).toContain('Reply to linkedin.com today.')
  })

  it('lists two hosts and counts the rest', () => {
    expect(buildFollowUpNotification(['linkedin.com', 'x.com']).body).toContain(
      'Reply to linkedin.com and x.com today.',
    )
    expect(
      buildFollowUpNotification(['linkedin.com', 'x.com', 'instagram.com', 'x.com']).body,
    ).toContain('Reply to linkedin.com, x.com and 1 more today.')
  })

  it('handles an empty host list', () => {
    expect(buildFollowUpNotification([]).body).toContain('Calendar page')
  })
})
