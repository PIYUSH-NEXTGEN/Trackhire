import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Bell, Database, Download, Lock } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { BackupRestorePanel } from '@/features/backup/BackupRestorePanel'
import { cn } from '@/lib/cn'
import { todayLocalDate } from '@/lib/dates'
import {
  checkAndNotifyDueFollowUps,
  getFollowUpNotificationPermission,
  loadFollowUpNotificationsEnabled,
  requestFollowUpNotificationPermission,
  saveFollowUpNotificationsEnabled,
  sendTestFollowUpNotification,
  type FollowUpNotificationPermission,
} from '@/lib/followUpNotifications'

const STORAGE_NOTES = [
  {
    icon: Database,
    title: 'Records & counters',
    text: 'Saved job links, outreach, activity history, preferences, and home-page counters stay on this device.',
  },
  {
    icon: Lock,
    title: 'Not encrypted at rest',
    text: 'Anyone who can open this browser profile can read your TrackHire data.',
  },
  {
    icon: Download,
    title: 'Keep a backup',
    text: 'Clearing site data, switching browsers, or losing this profile removes access to your records and counters.',
  },
]

const SETTINGS_LINKS = [
  { href: '#local-data', label: 'Local data' },
  { href: '#notifications', label: 'Notifications' },
  { href: '#backup', label: 'Backup & Restore' },
  { href: '#backup-export', label: 'Export' },
  { href: '#backup-restore', label: 'Restore' },
]

function FollowUpNotificationsSection() {
  const [permission, setPermission] = useState<FollowUpNotificationPermission>(() =>
    getFollowUpNotificationPermission(),
  )
  const [enabled, setEnabled] = useState(
    () => getFollowUpNotificationPermission() === 'granted' && loadFollowUpNotificationsEnabled(),
  )
  const [busy, setBusy] = useState(false)
  const [testMessage, setTestMessage] = useState<string | null>(null)

  const supported = permission !== 'unsupported'

  async function handleSendTest() {
    if (busy) return
    setBusy(true)
    setTestMessage(null)
    try {
      let nextPermission = permission
      if (nextPermission !== 'granted') {
        nextPermission = await requestFollowUpNotificationPermission()
        setPermission(nextPermission)
      }
      if (nextPermission !== 'granted') {
        setTestMessage('The browser did not allow notifications, so no test was sent.')
        return
      }
      setTestMessage(
        sendTestFollowUpNotification()
          ? 'Test notification sent. Check your desktop or notification area.'
          : 'Could not send the test notification.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function handleToggle() {
    if (busy) return
    setBusy(true)
    try {
      if (enabled) {
        saveFollowUpNotificationsEnabled(false)
        setEnabled(false)
        return
      }
      const nextPermission = await requestFollowUpNotificationPermission()
      setPermission(nextPermission)
      if (nextPermission === 'granted') {
        saveFollowUpNotificationsEnabled(true)
        setEnabled(true)
        await checkAndNotifyDueFollowUps(todayLocalDate())
      } else {
        saveFollowUpNotificationsEnabled(false)
        setEnabled(false)
      }
    } finally {
      setBusy(false)
    }
  }

  let statusText = 'Follow-up reminders are off.'
  if (permission === 'unsupported') {
    statusText = 'This browser does not support notifications.'
  } else if (permission === 'denied') {
    statusText =
      'Notifications are blocked for this site. Allow them in your browser settings to use reminders.'
  } else if (enabled) {
    statusText =
      'Follow-up reminders are on. You get one notification on each day a cold DM follow-up is due.'
  } else if (permission === 'default') {
    statusText = 'Turn reminders on to allow notifications from this browser.'
  }

  return (
    <section
      id="notifications"
      aria-labelledby="notifications-heading"
      className="flex scroll-mt-24 flex-col gap-4"
    >
      <div>
        <h2 id="notifications-heading" className="text-base font-semibold text-text">
          Follow-up notifications
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-text-muted">
          Get one browser notification on the day a cold DM follow-up is due. You get one
          notification per day, and you can turn reminders on or off here at any time.
        </p>
      </div>

      <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-surface px-4 py-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <Bell size={15} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-medium text-text">Cold DM follow-up reminders</h3>
            <p className="mt-0.5 text-sm leading-6 text-text-muted" role="status">
              {statusText}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span
            aria-hidden="true"
            className={cn(
              'text-xs font-medium transition-colors',
              enabled ? 'text-text' : 'text-text-subtle',
            )}
          >
            {enabled ? 'On' : 'Off'}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-labelledby="notifications-heading"
            onClick={() => void handleToggle()}
            disabled={!supported || busy}
            className={cn(
              'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 transition-all duration-200',
              'disabled:cursor-not-allowed disabled:opacity-50',
              enabled
                ? 'border-transparent bg-accent shadow-[0_0_0_3px_var(--m-accent-soft)]'
                : 'border-text-subtle bg-surface-muted hover:border-text',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'inline-block h-4 w-4 rounded-full shadow-md transition-transform duration-200 ease-out',
                enabled
                  ? 'translate-x-[22px] bg-accent-text'
                  : 'translate-x-0.5 bg-text-subtle',
              )}
            />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void handleSendTest()}
          disabled={!supported || busy}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-border bg-surface px-3.5 text-sm font-medium text-text transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Bell size={15} aria-hidden="true" />
          Send test notification
        </button>
        {testMessage && (
          <p role="status" className="text-xs text-text-muted">
            {testMessage}
          </p>
        )}
      </div>
    </section>
  )
}

export function SettingsPage() {
  const location = useLocation()

  useEffect(() => {
    if (!location.hash) return
    const target = document.getElementById(location.hash.slice(1))
    if (!target) return
    const frame = requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }))
    return () => cancelAnimationFrame(frame)
  }, [location.hash])

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Settings"
        description="Manage local data, export backups, and restore your job search."
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[180px_minmax(0,1fr)] lg:gap-12">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <nav
            aria-label="Settings sections"
            className="flex gap-1 overflow-x-auto border-b border-border pb-2 lg:flex-col lg:border-b-0 lg:pb-0"
          >
            {SETTINGS_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-sm text-text-muted transition-colors hover:bg-surface hover:text-text focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </aside>

        <div className="flex min-w-0 flex-col gap-12">
          <section
            id="local-data"
            aria-labelledby="storage-heading"
            className="flex scroll-mt-24 flex-col gap-6"
          >
            <div>
              <h2 id="storage-heading" className="text-base font-semibold text-text">
                Local data
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-text-muted">
                There is no account and no server copy. Your records live in IndexedDB and your
                home-page counters live in this browser&apos;s local storage.
              </p>
            </div>
            <ul className="flex flex-col divide-y divide-border border-y border-border">
              {STORAGE_NOTES.map((note) => (
                <li key={note.title} className="flex items-start gap-4 py-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                    <note.icon size={15} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-medium text-text">{note.title}</h3>
                    <p className="mt-0.5 max-w-2xl text-sm leading-6 text-text-muted">
                      {note.text}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <FollowUpNotificationsSection />

          <BackupRestorePanel />
        </div>
      </div>
    </div>
  )
}
