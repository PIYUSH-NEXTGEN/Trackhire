import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Monitor, Moon, Sun } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { BackupRestorePanel } from '@/features/backup/BackupRestorePanel'
import { ResumeVersionsSection } from '@/features/settings/ResumeVersionsSection'
import { useThemeStore } from '@/stores/themeStore'
import { THEMES, type ThemePreference } from '@/types/domain'
import { cn } from '@/lib/cn'

const THEME_OPTIONS: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
]

export function SettingsPage() {
  const location = useLocation()
  const theme = useThemeStore((s) => s.theme)
  const setTheme = useThemeStore((s) => s.setTheme)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!location.hash) return
    const target = document.getElementById(location.hash.slice(1))
    if (!target) return
    const frame = requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }))
    return () => cancelAnimationFrame(frame)
  }, [location.hash])

  async function handleThemeChange(next: ThemePreference) {
    if (next === theme || saving) return
    setError(null)
    setSaving(true)
    try {
      await setTheme(next)
    } catch {
      setError('Could not save the appearance setting. Your previous setting is still active.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Settings"
        description="Appearance, resume versions, local data, backup, and restore preferences."
      />

      <section aria-labelledby="appearance-heading" className="max-w-xl">
        <h2 id="appearance-heading" className="text-sm font-semibold text-text">
          Appearance
        </h2>
        <p className="mt-1 text-sm text-text-muted">
          Choose how TrackHire looks. System follows your device setting.
        </p>
        <div
          role="radiogroup"
          aria-labelledby="appearance-heading"
          className="mt-3 grid grid-cols-3 gap-2"
        >
          {THEME_OPTIONS.map((option) => {
            const selected = theme === option.value
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={saving}
                onClick={() => void handleThemeChange(option.value)}
                className={cn(
                  'flex items-center justify-center gap-2 rounded-md border px-3 py-2.5 text-sm transition-colors',
                  'disabled:cursor-not-allowed disabled:opacity-60',
                  selected
                    ? 'border-accent bg-accent-soft font-medium text-accent'
                    : 'border-border bg-surface text-text-muted hover:bg-surface-hover hover:text-text',
                )}
              >
                <option.icon size={15} aria-hidden="true" />
                {option.label}
              </button>
            )
          })}
        </div>
        {error && (
          <p role="alert" className="mt-2 text-xs text-danger">
            {error}
          </p>
        )}
        <p className="mt-2 text-xs text-text-subtle">
          Available themes: {THEMES.join(', ')}.
        </p>
      </section>

      <ResumeVersionsSection />

      <section aria-labelledby="storage-heading" className="max-w-xl">
        <h2 id="storage-heading" className="text-sm font-semibold text-text">
          Local data
        </h2>
        <p className="mt-1 text-sm text-text-muted">
          TrackHire stores your records in this browser using IndexedDB. There is no account and no
          server copy.
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-text-muted">
          <li>Your data is not encrypted at rest.</li>
          <li>
            Clearing this site&apos;s data, using another browser or device, or losing this browser
            profile removes access to your records.
          </li>
          <li>Export backups regularly to keep a safe copy of your data.</li>
        </ul>
      </section>

      <BackupRestorePanel />
    </div>
  )
}
