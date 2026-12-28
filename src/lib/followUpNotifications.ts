import { savedLinkRepository } from '@/db/repositories/savedLinks'
import { getColdDmFollowUps } from '@/lib/coldDmCalendar'
import { todayLocalDate } from '@/lib/dates'
import { describeLink } from '@/lib/links'
import type { ISODate } from '@/types/domain'

export const NOTIFICATIONS_ENABLED_STORAGE_KEY = 'trackit.followup-notifications.v1'
export const LAST_NOTIFIED_STORAGE_KEY = 'trackit.followup-notified.v1'

type ReadableStorage = Pick<Storage, 'getItem'>
type WritableStorage = Pick<Storage, 'setItem'>

function readStorage(key: string, storage?: ReadableStorage): string | null {
  try {
    return (storage ?? window.localStorage).getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string, storage?: WritableStorage): boolean {
  try {
    ;(storage ?? window.localStorage).setItem(key, value)
    return true
  } catch {
    return false
  }
}

/** True when the user turned follow-up reminders on. Defaults to off. */
export function loadFollowUpNotificationsEnabled(storage?: ReadableStorage): boolean {
  return readStorage(NOTIFICATIONS_ENABLED_STORAGE_KEY, storage) === 'on'
}

/** Saves the reminder setting. Returns false when browser storage rejects the write. */
export function saveFollowUpNotificationsEnabled(
  enabled: boolean,
  storage?: WritableStorage,
): boolean {
  return writeStorage(NOTIFICATIONS_ENABLED_STORAGE_KEY, enabled ? 'on' : 'off', storage)
}

/** Local date (YYYY-MM-DD) of the last follow-up notification we sent. */
export function loadLastNotifiedDate(storage?: ReadableStorage): ISODate | null {
  return readStorage(LAST_NOTIFIED_STORAGE_KEY, storage)
}

export function saveLastNotifiedDate(date: ISODate, storage?: WritableStorage): boolean {
  return writeStorage(LAST_NOTIFIED_STORAGE_KEY, date, storage)
}

export function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window
}

export type FollowUpNotificationPermission = NotificationPermission | 'unsupported'

export function getFollowUpNotificationPermission(): FollowUpNotificationPermission {
  if (!notificationsSupported()) return 'unsupported'
  return Notification.permission
}

export async function requestFollowUpNotificationPermission(): Promise<FollowUpNotificationPermission> {
  if (!notificationsSupported()) return 'unsupported'
  try {
    return await Notification.requestPermission()
  } catch {
    return Notification.permission
  }
}

export interface FollowUpNotificationContent {
  title: string
  body: string
}

/** Notification text for the cold DM chats due on a day. */
export function buildFollowUpNotification(hosts: string[]): FollowUpNotificationContent {
  const unique = Array.from(new Set(hosts.filter((host) => host.trim() !== '')))
  if (unique.length === 0) {
    return {
      title: 'Cold DM follow-up due today',
      body: 'Open Trackit on the Calendar page to see whom to reply to.',
    }
  }
  if (unique.length === 1) {
    return {
      title: 'Cold DM follow-up due today',
      body: `Reply to ${unique[0]} today. Open Trackit on the Calendar page to see the chat.`,
    }
  }
  if (unique.length === 2) {
    return {
      title: 'Cold DM follow-ups due today',
      body: `Reply to ${unique[0]} and ${unique[1]} today. Open Trackit on the Calendar page to see them.`,
    }
  }
  return {
    title: 'Cold DM follow-ups due today',
    body: `Reply to ${unique[0]}, ${unique[1]} and ${unique.length - 2} more today. Open Trackit on the Calendar page to see them.`,
  }
}

/**
 * Sends one browser notification for the cold DM follow-ups due today.
 * Does nothing when reminders are off, permission is missing, no chat is due,
 * or a notification was already sent today.
 */
let notificationCheck: Promise<boolean> | null = null
/** Fallback when local storage cannot save the notified date. */
let lastNotifiedInMemory: ISODate | null = null

export function checkAndNotifyDueFollowUps(today: ISODate = todayLocalDate()): Promise<boolean> {
  if (notificationCheck) return notificationCheck
  notificationCheck = runDueFollowUpCheck(today).finally(() => {
    notificationCheck = null
  })
  return notificationCheck
}

async function runDueFollowUpCheck(today: ISODate): Promise<boolean> {
  if (!notificationsSupported()) return false
  if (Notification.permission !== 'granted') return false
  if (!loadFollowUpNotificationsEnabled()) return false
  if (loadLastNotifiedDate() === today || lastNotifiedInMemory === today) return false

  let links
  try {
    links = await savedLinkRepository.list('coldDm')
  } catch {
    return false
  }

  const due = getColdDmFollowUps(links).filter((item) => item.dueDate === today)
  if (due.length === 0) return false

  const hosts = due.map((item) => describeLink(item.link.url).host)
  const { title, body } = buildFollowUpNotification(hosts)
  if (!(await showFollowUpNotification(title, body, `trackit-followups-${today}`))) return false

  saveLastNotifiedDate(today)
  lastNotifiedInMemory = today
  return true
}

const SERVICE_WORKER_READY_TIMEOUT_MS = 3000

function waitForActiveRegistration(
  registration: ServiceWorkerRegistration,
): Promise<ServiceWorkerRegistration | null> {
  if (registration.active) return Promise.resolve(registration)

  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(null), SERVICE_WORKER_READY_TIMEOUT_MS)
    navigator.serviceWorker.ready
      .then((ready) => {
        window.clearTimeout(timer)
        resolve(ready)
      })
      .catch(() => {
        window.clearTimeout(timer)
        resolve(null)
      })
  })
}

async function getNotificationRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null
  try {
    let registration = await navigator.serviceWorker.getRegistration()
    if (!registration && import.meta.env.PROD) {
      registration = await navigator.serviceWorker.register('/sw.js')
    }
    if (!registration) return null
    return await waitForActiveRegistration(registration)
  } catch {
    return null
  }
}

/**
 * Shows one browser notification now. Returns false when it cannot be shown.
 * Mobile Chrome only supports notifications through a service worker registration.
 */
export async function showFollowUpNotification(
  title: string,
  body: string,
  tag: string,
): Promise<boolean> {
  if (!notificationsSupported() || Notification.permission !== 'granted') return false

  const options: NotificationOptions = {
    body,
    tag,
    icon: '/icons/icon-192.png',
    data: { url: '/' },
  }

  const registration = await getNotificationRegistration()
  if (registration) {
    try {
      await registration.showNotification(title, options)
      return true
    } catch {
      // Fall through to the constructor for browsers that support it.
    }
  }

  try {
    const notification = new Notification(title, options)
    notification.onclick = () => {
      window.focus()
      notification.close()
    }
    return true
  } catch {
    return false
  }
}

/** Sends a sample follow-up notification so the user can see how it looks. */
export async function sendTestFollowUpNotification(): Promise<boolean> {
  const { title, body } = buildFollowUpNotification(['linkedin.com', 'x.com'])
  return showFollowUpNotification(title, body, 'trackit-followups-test')
}
