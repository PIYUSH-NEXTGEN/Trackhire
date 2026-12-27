import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { Database, Download, Lock } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { BackupRestorePanel } from '@/features/backup/BackupRestorePanel'

const STORAGE_NOTES = [
  {
    icon: Database,
    title: 'Records & counters',
    text: 'Applications, follow-ups, activity history, preferences, and home-page counters stay on this device.',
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

      <section
        aria-labelledby="storage-heading"
        className="overflow-hidden rounded-xl border border-border bg-surface"
      >
        <div className="border-b border-border bg-surface-muted/40 px-5 py-4">
          <h2 id="storage-heading" className="text-sm font-semibold text-text">
            Local data
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-text-muted">
            There is no account and no server copy. Your records live in IndexedDB and your
            home-page counters live in this browser&apos;s local storage.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-3">
          {STORAGE_NOTES.map((note) => (
            <div key={note.title} className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <note.icon size={15} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-medium text-text">{note.title}</h3>
                <p className="mt-0.5 text-xs leading-5 text-text-muted">{note.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <BackupRestorePanel />
    </div>
  )
}
