import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { BlotsAvatar } from '@winkfold/avatars/blots'
import { Minus, PartyPopper, Plus } from 'lucide-react'
import { cn } from '@/lib/cn'
import { OfferCelebration } from '@/features/landing/OfferCelebration'
import {
  clampSearchCount,
  loadSearchCounts,
  MAX_SEARCH_COUNT,
  saveSearchCounts,
  type SearchCounts,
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

export interface SearchCounterSectionProps {
  themeStyle: CSSProperties
  isDark: boolean
}

export function SearchCounterSection({ themeStyle, isDark }: SearchCounterSectionProps) {
  const [counts, setCounts] = useState<SearchCounts>(() => loadSearchCounts())
  const [celebration, setCelebration] = useState<{ count: number } | null>(null)

  const closeCelebration = useCallback(() => setCelebration(null), [])

  useEffect(() => {
    saveSearchCounts(counts)
  }, [counts])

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
        aria-labelledby="search-tally-title"
        className="relative z-10 flex min-h-screen flex-col bg-[var(--l-bg)] px-5 pb-4 pt-20 text-left sm:px-8 sm:pb-5 sm:pt-24"
      >
        <div className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col">
          <h2
            id="search-tally-title"
            className="max-w-[680px] text-[clamp(34px,4.6vw,58px)] font-bold leading-[1.03] tracking-[-0.045em] text-[var(--l-text)]"
          >
            Every send. Every reply.
            <br />
            Counted.
          </h2>

          <div className="mt-8 flex flex-1 flex-col sm:mt-10">
            <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-[var(--l-border)] bg-[var(--l-surface)] shadow-[0_24px_60px_-42px_rgba(0,0,0,0.55)]">
              <div className="flex flex-col gap-1.5 border-b border-[var(--l-border)] bg-[var(--l-surface)] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-7">
                <p className="text-[11px] text-[var(--l-muted)]">
                  Counts are saved in this browser only.
                </p>
                <p className="text-[11px] text-[var(--l-muted)]">
                  Auto-saved in this browser · Click a number to edit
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
