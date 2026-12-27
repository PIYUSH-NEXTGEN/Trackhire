import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { Database, Download, Lock } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { BackupRestorePanel } from '@/features/backup/BackupRestorePanel'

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
  { href: '#backup', label: 'Backup & Restore' },
  { href: '#backup-export', label: 'Export' },
  { href: '#backup-restore', label: 'Restore' },
]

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

          <BackupRestorePanel />
        </div>
      </div>
    </div>
  )
}
