import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowUpRight, Minus, Plus, Sparkles } from 'lucide-react'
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
  caption: string
}

const VOLUME_COUNTERS: CounterDefinition<VolumeKey>[] = [
  {
    key: 'applied',
    label: 'Jobs applied',
    caption: 'Roles you have sent an application to.',
  },
  {
    key: 'outreach',
    label: 'Cold DMs & emails',
    caption: 'Messages sent without a warm introduction.',
  },
]

const OUTCOME_COUNTERS: CounterDefinition<OutcomeKey>[] = [
  {
    key: 'replied',
    label: 'People replied',
    caption: 'Anyone who wrote back.',
  },
  {
    key: 'interviews',
    label: 'Interviews',
    caption: 'Interviews you have given.',
  },
  {
    key: 'rejected',
    label: 'Rejected',
    caption: 'Rejections you have received.',
  },
  {
    key: 'offers',
    label: 'Offers',
    caption: 'Offers you have received.',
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
  index: string
  label: string
  caption: string
  value: number
  onChange: (value: number) => void
}

function VolumeCounter({ index, label, caption, value, onChange }: VolumeCounterProps) {
  const [step, setStep] = useState<number>(1)

  const decrease = () => onChange(clampSearchCount(value - step))
  const increase = () => onChange(clampSearchCount(value + step))

  return (
    <div className="flex min-w-0 flex-col bg-[var(--l-surface)] p-5 sm:p-7 lg:p-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-[13px] font-semibold tracking-[-0.01em] text-[var(--l-text)]">
            {label}
          </h3>
          <p className="mt-1 text-[12px] text-[var(--l-muted)]">{caption}</p>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--l-muted)]">
          {index}
        </span>
      </div>

      <div className="mt-8 flex items-center gap-2.5 sm:gap-4">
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
  caption: string
  value: number
  onChange: (value: number) => void
  onOffer?: (next: number) => void
  isOffer?: boolean
}

function OutcomeCounter({
  label,
  caption,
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
        'flex min-w-0 flex-col p-5 sm:p-6',
        isOffer ? 'bg-[var(--l-offer-soft)]' : 'bg-[var(--l-surface)]',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[12px] font-semibold tracking-[-0.005em] text-[var(--l-text)]">
          {label}
        </h3>
        {isOffer ? (
          <Sparkles
            size={14}
            strokeWidth={1.8}
            className="text-[var(--l-offer-ink)]"
            aria-hidden="true"
          />
        ) : null}
      </div>
      <p className="mt-1 min-h-[18px] text-[12px] text-[var(--l-muted)]">{caption}</p>

      <div className="mt-6 flex items-center gap-2">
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

      {isOffer ? (
        <button
          type="button"
          disabled={value >= MAX_SEARCH_COUNT}
          onClick={() => onOffer?.(clampSearchCount(value + 1))}
          className="mt-5 inline-flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-[var(--l-offer-border)] bg-[var(--l-text)] px-3.5 text-[12px] font-semibold text-[var(--l-bg)] transition-colors hover:bg-[var(--l-accent-hover)] disabled:pointer-events-none disabled:opacity-40"
        >
          <span>I got an offer</span>
          <ArrowUpRight size={15} strokeWidth={2} aria-hidden="true" />
        </button>
      ) : null}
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
        className="relative z-10 border-t border-[var(--l-border)] bg-[var(--l-bg)] px-5 py-20 text-left sm:px-8 sm:py-28"
      >
        <div className="mx-auto max-w-[1120px]">
          <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_360px] md:items-end">
            <div>
              <p className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--l-muted)]">
                <span aria-hidden="true" className="h-px w-6 bg-[var(--l-border-strong)]" />
                The search ledger
              </p>
              <h2
                id="search-tally-title"
                className="mt-5 max-w-[680px] text-[clamp(34px,4.6vw,58px)] font-bold leading-[1.03] tracking-[-0.045em] text-[var(--l-text)]"
              >
                Every send. Every reply.
                <br />
                Counted.
              </h2>
            </div>

            <p className="max-w-[360px] text-[15px] leading-[1.7] text-[var(--l-muted)] md:justify-self-end md:pb-1">
              Keep an honest tally of what you put into the search and what comes back. Use the
              steppers, pick a step, or type an exact number.
            </p>
          </div>

          <div className="mt-10 overflow-hidden rounded-2xl border border-[var(--l-border)] bg-[var(--l-surface)] shadow-[0_24px_60px_-42px_rgba(0,0,0,0.55)]">
            <div className="flex flex-col gap-2 border-b border-[var(--l-border)] bg-[var(--l-surface)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
              <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--l-muted)]">
                <span
                  aria-hidden="true"
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-[var(--l-border-strong)]"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--l-text)]" />
                </span>
                Running tally
              </div>
              <p className="text-[11px] text-[var(--l-muted)]">
                Auto-saved in this browser · Click a number to edit
              </p>
            </div>

            <div className="grid gap-px bg-[var(--l-border)] sm:grid-cols-2">
              {VOLUME_COUNTERS.map((counter, index) => (
                <VolumeCounter
                  key={counter.key}
                  index={String(index + 1).padStart(2, '0')}
                  label={counter.label}
                  caption={counter.caption}
                  value={counts[counter.key]}
                  onChange={(value) => updateCount(counter.key, value)}
                />
              ))}
            </div>

            <div className="flex items-center justify-between gap-4 border-y border-[var(--l-border)] bg-[var(--l-surface)] px-5 py-3.5 sm:px-7">
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--l-muted)]">
                What came back
              </p>
              <p className="hidden text-[11px] text-[var(--l-muted)] sm:block">
                Replies, interviews, rejections, offers.
              </p>
            </div>

            <div className="grid gap-px bg-[var(--l-border)] sm:grid-cols-2 lg:grid-cols-4">
              {OUTCOME_COUNTERS.map((counter) => (
                <OutcomeCounter
                  key={counter.key}
                  label={counter.label}
                  caption={counter.caption}
                  value={counts[counter.key]}
                  onChange={(value) => updateCount(counter.key, value)}
                  onOffer={counter.key === 'offers' ? logOffer : undefined}
                  isOffer={counter.key === 'offers'}
                />
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--l-muted)]">
            <p>Counts are saved in this browser only.</p>
            <p className="font-mono uppercase tracking-[0.14em]">Mirai · private by default</p>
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
