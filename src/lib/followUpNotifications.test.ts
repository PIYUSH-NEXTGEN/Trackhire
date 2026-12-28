import { afterEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/db/database'
import { savedLinkRepository } from '@/db/repositories/savedLinks'
import { todayLocalDate } from '@/lib/dates'
import {
  buildFollowUpNotification,
  checkAndNotifyDueFollowUps,
  LAST_NOTIFIED_STORAGE_KEY,
  loadFollowUpNotificationsEnabled,
  loadLastNotifiedDate,
  NOTIFICATIONS_ENABLED_STORAGE_KEY,
  requestFollowUpNotificationPermission,
  saveFollowUpNotificationsEnabled,
  saveLastNotifiedDate,
  sendTestFollowUpNotification,
  showFollowUpNotification,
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

  it('returns false when browser storage rejects a setting write', () => {
    const blocked = {
      setItem: () => {
        throw new Error('blocked')
      },
    }
    expect(saveFollowUpNotificationsEnabled(true, blocked)).toBe(false)
    expect(saveLastNotifiedDate('2026-12-28', blocked)).toBe(false)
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

describe('due follow-up notification sending', () => {
  afterEach(async () => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    localStorage.clear()
    await db.savedLinks.clear()
  })

  function fakeNotification(options: {
    permission?: NotificationPermission
    throwOnConstruct?: boolean
    requestPermission?: () => Promise<NotificationPermission>
  } = {}) {
    const sent: Array<{ title: string; body?: string; tag?: string }> = []
    class FakeNotification {
      static permission: NotificationPermission = options.permission ?? 'granted'
      static requestPermission = options.requestPermission ?? vi.fn(async () => 'granted')
      onclick: (() => void) | null = null
      constructor(title: string, init?: NotificationOptions) {
        if (options.throwOnConstruct) throw new Error('not allowed')
        sent.push({ title, body: init?.body, tag: init?.tag })
      }
      close() {}
    }
    vi.stubGlobal('Notification', FakeNotification)
    return { sent, FakeNotification }
  }

  async function seedDueLink(id: string, dueDate: string, host = 'chat.example') {
    const [year, month, day] = dueDate.split('-').map(Number)
    const created = new Date(year, month - 1, day - 1, 12, 0, 0).toISOString()
    await db.savedLinks.add({
      id,
      kind: 'coldDm',
      url: `https://${host}/${id}`,
      followUpDays: 1,
      createdAt: created,
      updatedAt: created,
    })
  }

  it('does nothing when reminders are off, permission is missing, or no chat is due', async () => {
    await seedDueLink('notify-off', '2031-05-01')
    const remindersOff = fakeNotification()
    expect(await checkAndNotifyDueFollowUps('2031-05-01')).toBe(false)
    expect(remindersOff.sent).toHaveLength(0)

    saveFollowUpNotificationsEnabled(true)
    const denied = fakeNotification({ permission: 'denied' })
    expect(await checkAndNotifyDueFollowUps('2031-05-01')).toBe(false)
    expect(denied.sent).toHaveLength(0)

    const noDueToday = fakeNotification()
    expect(await checkAndNotifyDueFollowUps('2031-05-02')).toBe(false)
    expect(noDueToday.sent).toHaveLength(0)
  })

  it('does not notify for an overdue follow-up on a later day', async () => {
    await seedDueLink('notify-late', '2031-05-03')
    saveFollowUpNotificationsEnabled(true)
    const { sent } = fakeNotification()

    expect(await checkAndNotifyDueFollowUps('2031-05-04')).toBe(false)
    expect(sent).toHaveLength(0)
  })

  it('sends one notification with host names and saves the notified date', async () => {
    await seedDueLink('notify-a', '2031-05-05', 'linkedin.com')
    await seedDueLink('notify-b', '2031-05-05', 'x.com')
    saveFollowUpNotificationsEnabled(true)
    const { sent } = fakeNotification()

    expect(await checkAndNotifyDueFollowUps('2031-05-05')).toBe(true)
    expect(sent).toHaveLength(1)
    expect(sent[0]?.title).toBe('Cold DM follow-ups due today')
    expect(sent[0]?.body).toContain('Reply to linkedin.com and x.com today.')
    expect(loadLastNotifiedDate()).toBe('2031-05-05')

    expect(await checkAndNotifyDueFollowUps('2031-05-05')).toBe(false)
    expect(sent).toHaveLength(1)
  })

  it('deduplicates concurrent checks into one notification', async () => {
    await seedDueLink('notify-concurrent', '2031-05-06')
    saveFollowUpNotificationsEnabled(true)
    const { sent } = fakeNotification()

    const results = await Promise.all([
      checkAndNotifyDueFollowUps('2031-05-06'),
      checkAndNotifyDueFollowUps('2031-05-06'),
    ])
    expect(results).toEqual([true, true])
    expect(sent).toHaveLength(1)
  })

  it('returns false without saving the date when the browser refuses to show it', async () => {
    await seedDueLink('notify-throw', '2031-05-07')
    saveFollowUpNotificationsEnabled(true)
    const { sent } = fakeNotification({ throwOnConstruct: true })

    expect(await checkAndNotifyDueFollowUps('2031-05-07')).toBe(false)
    expect(loadLastNotifiedDate()).toBeNull()
    expect(sent).toHaveLength(0)
  })

  it('returns false when reading saved links fails', async () => {
    saveFollowUpNotificationsEnabled(true)
    const { sent } = fakeNotification()
    vi.spyOn(savedLinkRepository, 'list').mockRejectedValue(new Error('db closed'))

    expect(await checkAndNotifyDueFollowUps('2031-05-08')).toBe(false)
    expect(sent).toHaveLength(0)
  })

  it('sends only one notification per day even when local storage cannot save the date', async () => {
    const today = todayLocalDate()
    const [year, month, day] = today.split('-').map(Number)
    const created = new Date(year, month - 1, day - 1, 12, 0, 0).toISOString()
    await db.savedLinks.add({
      id: 'notify-test',
      kind: 'coldDm',
      url: 'https://chat.example/notify-test',
      followUpDays: 1,
      createdAt: created,
      updatedAt: created,
    })
    saveFollowUpNotificationsEnabled(true)
    const sent: string[] = []
    class FakeNotification {
      static permission = 'granted'
      onclick = null
      constructor(title: string) {
        sent.push(title)
      }
      close() {}
    }
    vi.stubGlobal('Notification', FakeNotification)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })

    try {
      expect(await checkAndNotifyDueFollowUps(today)).toBe(true)
      expect(await checkAndNotifyDueFollowUps(today)).toBe(false)
      expect(sent).toHaveLength(1)
    } finally {
      await db.savedLinks.delete('notify-test')
    }
  })
})

describe('follow-up notification permission and test sending', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('requests permission and falls back to the current permission if the request throws', async () => {
    fakePermissionNotification('default', async () => 'granted')
    expect(await requestFollowUpNotificationPermission()).toBe('granted')

    fakePermissionNotification('denied', async () => {
      throw new Error('blocked')
    })
    expect(await requestFollowUpNotificationPermission()).toBe('denied')
  })

  it('shows a test notification only when permission is granted', async () => {
    const { sent } = fakePermissionNotification('denied')
    expect(await showFollowUpNotification('Title', 'Body', 'tag')).toBe(false)
    expect(await sendTestFollowUpNotification()).toBe(false)
    expect(sent).toHaveLength(0)

    const granted = fakePermissionNotification('granted')
    expect(await sendTestFollowUpNotification()).toBe(true)
    expect(granted.sent).toEqual([
      {
        title: 'Cold DM follow-ups due today',
        body: 'Reply to linkedin.com and x.com today. Open Trackit on the Calendar page to see them.',
        tag: 'trackit-followups-test',
      },
    ])
  })

  it('uses the service worker when the Notification constructor is unavailable', async () => {
    class ThrowingNotification {
      static permission: NotificationPermission = 'granted'
      constructor() {
        throw new TypeError('Illegal constructor')
      }
    }
    vi.stubGlobal('Notification', ThrowingNotification)

    const showNotification = vi.fn(async () => undefined)
    const registration = { active: {}, showNotification }
    vi.stubGlobal('navigator', {
      serviceWorker: {
        getRegistration: vi.fn(async () => registration),
        ready: Promise.resolve(registration),
      },
    })

    expect(await sendTestFollowUpNotification()).toBe(true)
    expect(showNotification).toHaveBeenCalledWith(
      'Cold DM follow-ups due today',
      expect.objectContaining({
        body: 'Reply to linkedin.com and x.com today. Open Trackit on the Calendar page to see them.',
        tag: 'trackit-followups-test',
      }),
    )
  })

  function fakePermissionNotification(
    permission: NotificationPermission,
    requestPermission: () => Promise<NotificationPermission> = async () => permission,
  ) {
    const sent: Array<{ title: string; body?: string; tag?: string }> = []
    class FakeNotification {
      static permission = permission
      static requestPermission = requestPermission
      onclick: (() => void) | null = null
      constructor(title: string, init?: NotificationOptions) {
        sent.push({ title, body: init?.body, tag: init?.tag })
      }
      close() {}
    }
    vi.stubGlobal('Notification', FakeNotification)
    return { sent }
  }
})
