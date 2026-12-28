import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { BlotsAvatar } from '@winkfold/avatars/blots'
import { Download, Minus, PartyPopper, Plus, Star } from 'lucide-react'
import { ShineButton } from '@/components/ui/shine-button'
import { cn } from '@/lib/cn'
import { downloadTextFile } from '@/lib/download'
import { storageErrorMessage } from '@/lib/storageErrors'
import { preferencesRepository } from '@/db/repositories/preferences'
import { useBackupReminderStore } from '@/stores/backupStore'
import { backupFilename, createBackup, serializeBackup } from '@/services/backup/backupExport'
import { OfferCelebration } from '@/features/landing/OfferCelebration'
import {
  clampSearchCount,
  MAX_SEARCH_COUNT,
  readSearchCounts,
  saveSearchCounts,
  SEARCH_COUNTS_STORAGE_KEY,
  type SearchCounts,
  type SearchCountsLoadStatus,
} from '@/features/landing/searchCounts'

type VolumeKey = 'applied' | 'outreach'
type OutcomeKey = 'replied' | 'interviews' | 'rejected' | 'offers'

interface CounterDefinition<K extends keyof SearchCounts> {
  key: K
  label: string
  avatar: string
}

const VOLUME_COUNTERS: CounterDefinition<VolumeKey>[] = [
  {
    key: 'applied',
    label: 'Jobs applied',
    avatar: 'blots/snooze',
  },
  {
    key: 'outreach',
    label: 'Cold DMs & emails',
    avatar: 'blots/sly',
  },
]

const OUTCOME_COUNTERS: CounterDefinition<OutcomeKey>[] = [
  {
    key: 'replied',
    label: 'People replied',
    avatar: 'blots/wink',
  },
  {
    key: 'interviews',
    label: 'Interviews',
    avatar: 'blots/yippee',
  },
  {
    key: 'rejected',
    label: 'Rejected',
    avatar: 'blots/hmph',
  },
  {
    key: 'offers',
    label: 'Offers',
    avatar: 'blots/swoon',
  },
]

const STEP_OPTIONS = [1, 5, 10] as const

interface CountInputProps {
  value: number
  label: string
  onChange: (value: number) => void
  size?: 'lg' | 'md'
}

function CountInput({ value, label, onChange, size = 'md' }: CountInputProps) {
  const [draft, setDraft] = useState(() => String(value))

  useEffect(() => {
    setDraft(String(value))
  }, [value])

  const commit = () => {
    const parsed = draft === '' ? 0 : Number.parseInt(draft, 10)
    const next = clampSearchCount(parsed)
    onChange(next)
    setDraft(String(next))
  }

  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      aria-label={label}
      value={draft}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => {
        const raw = event.target.value.replace(/[^0-9]/g, '').slice(0, 6)
        setDraft(raw)
        if (raw !== '') onChange(clampSearchCount(Number.parseInt(raw, 10)))
      }}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.currentTarget.blur()
        } else if (event.key === 'ArrowUp') {
          event.preventDefault()
          const next = clampSearchCount(value + 1)
          onChange(next)
          setDraft(String(next))
        } else if (event.key === 'ArrowDown') {
          event.preventDefault()
          const next = clampSearchCount(value - 1)
          onChange(next)
          setDraft(String(next))
        }
      }}
      className={cn(
        'w-full min-w-0 bg-transparent text-center font-semibold leading-none text-[var(--l-text)] outline-none tabular-nums',
        size === 'lg'
          ? 'h-[68px] text-[clamp(44px,5.2vw,66px)] tracking-[-0.055em]'
          : 'h-10 text-[clamp(28px,4vw,36px)] tracking-[-0.045em]',
      )}
    />
  )
}

interface StepButtonProps {
  label: string
  onClick: () => void
  disabled?: boolean
  size?: 'lg' | 'sm'
  children: ReactNode
}

function StepButton({ label, onClick, disabled = false, size = 'lg', children }: StepButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-lg border border-[var(--l-border)] bg-[var(--l-bg)] text-[var(--l-text)] transition-[background-color,border-color,transform] hover:border-[var(--l-border-strong)] hover:bg-[var(--l-surface-hover)] active:scale-[0.95] disabled:pointer-events-none disabled:opacity-35',
        size === 'lg' ? 'h-11 w-11' : 'h-9 w-9',
      )}
    >
      {children}
    </button>
  )
}

interface VolumeCounterProps {
  label: string
  avatar: string
  value: number
  onChange: (value: number) => void
}

function VolumeCounter({ label, avatar, value, onChange }: VolumeCounterProps) {
  const [step, setStep] = useState<number>(1)

  const decrease = () => onChange(clampSearchCount(value - step))
  const increase = () => onChange(clampSearchCount(value + step))

  return (
    <div className="flex min-w-0 flex-col justify-center bg-[var(--l-surface)] p-5 sm:p-7 lg:p-8">
      <div className="relative flex min-h-12 items-center justify-center">
        <BlotsAvatar
          avatar={avatar}
          size={48}
          interactive
          className="absolute left-0 top-1/2 -translate-y-1/2"
        />
        <h3 className="px-14 text-center text-[17px] font-semibold tracking-[-0.02em] text-[var(--l-text)] sm:text-[18px]">
          {label}
        </h3>
      </div>

      <div className="mt-7 flex items-center gap-2.5 sm:gap-4">
        <StepButton
          label={`Decrease ${label} by ${step}`}
          onClick={decrease}
          disabled={value <= 0}
        >
          <Minus size={16} strokeWidth={2} aria-hidden="true" />
        </StepButton>

        <div className="min-w-0 flex-1 border-b border-[var(--l-border)] pb-2 transition-colors focus-within:border-[var(--l-text)]">
          <CountInput size="lg" value={value} label={label} onChange={onChange} />
        </div>

        <StepButton
          label={`Increase ${label} by ${step}`}
          onClick={increase}
          disabled={value >= MAX_SEARCH_COUNT}
        >
          <Plus size={16} strokeWidth={2} aria-hidden="true" />
        </StepButton>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--l-muted)]">
          Step
        </span>
        <div
          role="group"
          aria-label={`${label} step size`}
          className="flex items-center gap-0.5 rounded-lg border border-[var(--l-border)] bg-[var(--l-bg)] p-0.5"
        >
          {STEP_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={step === option}
              onClick={() => setStep(option)}
              className={cn(
                'h-7 min-w-8 rounded-md px-2 text-[11px] font-semibold tabular-nums transition-colors',
                step === option
                  ? 'bg-[var(--l-text)] text-[var(--l-bg)]'
                  : 'text-[var(--l-muted)] hover:text-[var(--l-text)]',
              )}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

interface OutcomeCounterProps {
  label: string
  avatar: string
  value: number
  onChange: (value: number) => void
  onOffer?: (next: number) => void
  isOffer?: boolean
}

function OutcomeCounter({
  label,
  avatar,
  value,
  onChange,
  onOffer,
  isOffer = false,
}: OutcomeCounterProps) {
  const decrease = () => onChange(clampSearchCount(value - 1))

  const increase = () => {
    const next = clampSearchCount(value + 1)
    if (isOffer && onOffer) onOffer(next)
    else onChange(next)
  }

  return (
    <div
      className={cn(
        'flex min-w-0 flex-col justify-center p-5 sm:p-6',
        isOffer ? 'bg-[var(--l-offer-soft)]' : 'bg-[var(--l-surface)]',
      )}
    >
      <div className="relative flex min-h-12 items-center justify-center">
        <BlotsAvatar
          avatar={avatar}
          size={48}
          interactive
          className="absolute left-0 top-1/2 -translate-y-1/2"
        />
        <h3 className="px-12 text-center text-[15px] font-semibold tracking-[-0.015em] text-[var(--l-text)]">
          {label}
        </h3>
        {isOffer ? (
          <PartyPopper
            size={16}
            strokeWidth={1.8}
            className="absolute right-0 top-1/2 -translate-y-1/2 text-[var(--l-offer-ink)]"
            aria-hidden="true"
          />
        ) : null}
      </div>

      <div className="mt-7 flex items-center gap-2">
        <StepButton
          size="sm"
          label={`Decrease ${label} by 1`}
          onClick={decrease}
          disabled={value <= 0}
        >
          <Minus size={14} strokeWidth={2} aria-hidden="true" />
        </StepButton>

        <div className="min-w-0 flex-1 border-b border-[var(--l-border)] pb-1 transition-colors focus-within:border-[var(--l-text)]">
          <CountInput size="md" value={value} label={label} onChange={onChange} />
        </div>

        <StepButton
          size="sm"
          label={`Increase ${label} by 1`}
          onClick={increase}
          disabled={value >= MAX_SEARCH_COUNT}
        >
          <Plus size={14} strokeWidth={2} aria-hidden="true" />
        </StepButton>
      </div>

    </div>
  )
}

const REPO_URL = 'https://github.com/PIYUSH-NEXTGEN/MIRAI'
const REPO_STARS_URL = 'https://api.github.com/repos/PIYUSH-NEXTGEN/MIRAI'
const REPO_STARS_TIMEOUT_MS = 10_000

function initialStorageError(status: SearchCountsLoadStatus): string | null {
  if (status === 'invalid') {
    return 'Saved counters could not be read from this browser. New changes will replace them.'
  }
  if (status === 'unavailable') {
    return 'Counters could not be read from this browser. Check site storage settings.'
  }
  return null
}

function formatStars(count: number): string {
  return count >= 1000 ? `${(count / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(count)
}

export interface SearchCounterSectionProps {
  themeStyle: CSSProperties
  isDark: boolean
}

export function SearchCounterSection({ themeStyle, isDark }: SearchCounterSectionProps) {
  const [initialLoad] = useState(() => readSearchCounts())
  const [counts, setCounts] = useState<SearchCounts>(initialLoad.counts)
  const [celebration, setCelebration] = useState<{ count: number } | null>(null)
  const [stars, setStars] = useState<number | null>(null)
  const [exporting, setExporting] = useState(false)
  const [storageError, setStorageError] = useState<string | null>(() =>
    initialStorageError(initialLoad.status),
  )
  const [exportMessage, setExportMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  )
  const [includeColdDm, setIncludeColdDm] = useState(false)
  const markExported = useBackupReminderStore((state) => state.markExported)
  const skipInitialSave = initialLoad.status === 'invalid' || initialLoad.status === 'unavailable'
  const didMountRef = useRef(false)

  const closeCelebration = useCallback(() => setCelebration(null), [])

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true
      if (skipInitialSave) return
    }
    setStorageError(
      saveSearchCounts(counts)
        ? null
        : 'Counters could not be saved in this browser. Check site storage settings.',
    )
  }, [counts, skipInitialSave])

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== SEARCH_COUNTS_STORAGE_KEY) return
      const loaded = readSearchCounts()
      if (loaded.status === 'invalid' || loaded.status === 'unavailable') {
        setStorageError(initialStorageError(loaded.status))
        return
      }
      setStorageError(null)
      setCounts(loaded.counts)
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), REPO_STARS_TIMEOUT_MS)
    fetch(REPO_STARS_URL, { signal: controller.signal, headers: { Accept: 'application/vnd.github+json' } })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { stargazers_count?: unknown } | null) => {
        if (typeof data?.stargazers_count === 'number') setStars(data.stargazers_count)
      })
      .catch(() => undefined)
      .finally(() => window.clearTimeout(timeout))
    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [])

  const handleExport = async () => {
    if (exporting) return
    setExporting(true)
    setExportMessage(null)
    try {
      const backup = await createBackup(undefined, undefined, () => counts, { includeColdDm })
      const filename = backupFilename(backup.exportedAt)
      downloadTextFile(filename, serializeBackup(backup), 'application/json')
      setExportMessage({ tone: 'success', text: `Backup exported: ${filename}.` })
      try {
        await preferencesRepository.set('lastBackupAt', backup.exportedAt)
        markExported(backup.exportedAt)
      } catch {
        setExportMessage({
          tone: 'success',
          text: `Backup exported: ${filename}. Could not save the reminder date in browser storage.`,
        })
      }
    } catch (error) {
      setExportMessage({
        tone: 'error',
        text: storageErrorMessage(error, 'Could not export the backup. Your data is unchanged.'),
      })
    } finally {
      setExporting(false)
    }
  }

  const updateCount = useCallback((key: keyof SearchCounts, value: number) => {
    setCounts((current) => ({ ...current, [key]: clampSearchCount(value) }))
  }, [])

  const logOffer = (next: number) => {
    const sanitized = clampSearchCount(next)
    updateCount('offers', sanitized)
    setCelebration({ count: sanitized })
  }

  return (
    <>
      <section
        id="counters"
        aria-labelledby="search-tally-title"
        className="relative z-10 flex min-h-screen scroll-mt-0 flex-col bg-[var(--l-bg)] px-5 pb-10 pt-20 text-left sm:px-8 sm:pb-14 sm:pt-24"
      >
        <div className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <h2
            id="search-tally-title"
            className="max-w-[680px] text-[clamp(34px,4.6vw,58px)] font-bold leading-[1.03] tracking-[-0.045em] text-[var(--l-text)]"
          >
            Count Everything.
          </h2>
          <div className="flex flex-col items-end gap-2">
          <div className="flex flex-wrap items-center justify-end gap-3">
            <ShineButton onClick={() => void handleExport()} disabled={exporting}>
              <Download size={16} strokeWidth={2} aria-hidden="true" />
              {exporting ? 'Exporting…' : 'Export backup'}
            </ShineButton>
            <ShineButton href={REPO_URL} ariaLabel="Star on GitHub">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                <path d="M12 .5a12 12 0 0 0-3.79 23.39c.6.11.82-.26.82-.58v-2.04c-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.09-.75.08-.73.08-.73 1.2.09 1.84 1.24 1.84 1.24 1.07 1.84 2.81 1.31 3.5 1 .1-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.13-.3-.54-1.52.11-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6.01 0c2.29-1.55 3.3-1.23 3.3-1.23.65 1.66.24 2.88.12 3.18.77.84 1.23 1.91 1.23 3.22 0 4.61-2.81 5.62-5.49 5.92.43.37.81 1.1.81 2.22v3.29c0 .32.22.7.83.58A12 12 0 0 0 12 .5Z" />
              </svg>
              Star on GitHub
              <strong className="ml-1 inline-flex items-center gap-1 rounded-lg border border-current px-2 py-0.5 text-[12px] font-semibold tabular-nums opacity-70">
                <Star size={12} strokeWidth={2} aria-hidden="true" />
                {stars !== null ? formatStars(stars) : '—'}
              </strong>
            </ShineButton>
          </div>
            <label className="flex max-w-[320px] items-start gap-2 text-left text-[11px] leading-4 text-[var(--l-muted)]">
              <input
                type="checkbox"
                checked={includeColdDm}
                onChange={(event) => setIncludeColdDm(event.target.checked)}
                disabled={exporting}
                className="mt-0.5 accent-current"
              />
              <span>
                <span className="font-semibold text-[var(--l-text)]">
                  Include Cold DM links in exports
                </span>
                <span className="block">
                  Off: job portal links only. On: Cold DM links and follow-up days are included too.
                </span>
              </span>
            </label>
            {exportMessage ? (
              <p
                role={exportMessage.tone === 'error' ? 'alert' : 'status'}
                className={cn(
                  'text-right text-[12px]',
                  exportMessage.tone === 'error' ? 'text-[var(--l-offer-ink)]' : 'text-[var(--l-muted)]',
                )}
              >
                {exportMessage.text}
              </p>
            ) : null}
            {storageError ? (
              <p role="alert" className="text-right text-[12px] text-[var(--l-offer-ink)]">
                {storageError}
              </p>
            ) : null}
          </div>
          </div>

          <div className="mt-8 flex flex-1 flex-col sm:mt-10">
            <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-[var(--l-border)] bg-[var(--l-surface)] shadow-[0_24px_60px_-42px_rgba(0,0,0,0.55)]">
              <div className="flex flex-col gap-1.5 border-b border-[var(--l-border)] bg-[var(--l-surface)] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-7">
                <p className="text-[11px] text-[var(--l-muted)]">
                  Counts are saved in this browser only.
                </p>
                <p className="text-[11px] text-[var(--l-muted)]">
                  {storageError
                    ? 'Counter storage needs attention'
                    : 'Auto-saved in this browser · Click a number to edit'}
                </p>
              </div>

              <div className="grid flex-1 gap-px bg-[var(--l-border)] sm:grid-cols-2">
                {VOLUME_COUNTERS.map((counter) => (
                  <VolumeCounter
                    key={counter.key}
                    label={counter.label}
                    avatar={counter.avatar}
                    value={counts[counter.key]}
                    onChange={(value) => updateCount(counter.key, value)}
                  />
                ))}
              </div>

              <div className="grid flex-1 gap-px border-t border-[var(--l-border)] bg-[var(--l-border)] sm:grid-cols-2 xl:grid-cols-4">
                {OUTCOME_COUNTERS.map((counter) => (
                  <OutcomeCounter
                    key={counter.key}
                    label={counter.label}
                    avatar={counter.avatar}
                    value={counts[counter.key]}
                    onChange={(value) => updateCount(counter.key, value)}
                    onOffer={counter.key === 'offers' ? logOffer : undefined}
                    isOffer={counter.key === 'offers'}
                  />
                ))}
              </div>
            </div>
          </div>

        </div>
      </section>

      <OfferCelebration
        open={celebration !== null}
        offerCount={celebration?.count ?? counts.offers}
        isDark={isDark}
        themeStyle={themeStyle}
        onClose={closeCelebration}
      />
    </>
  )
}
