import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, Briefcase, Mail, MessageCircle } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import type { SavedLink } from '@/types/domain'
import { savedLinkRepository } from '@/db/repositories/savedLinks'
import { todayLocalDate } from '@/lib/dates'
import { SavedLinksSection } from '@/features/dashboard/SavedLinksSection'

interface DashboardData {
  savedLinks: SavedLink[]
}

const FEEDBACK_EMAIL = 'piyush.intech@gmail.com'
const X_PROFILE_URL = 'https://x.com/Piyush_NextGen'
const FEEDBACK_SUBJECT = 'Trackit feedback'
const FEEDBACK_BODY = 'Hi Piyush,\n\nI have an idea for Trackit:\n\n'
const GMAIL_COMPOSE_URL = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
  FEEDBACK_EMAIL,
)}&su=${encodeURIComponent(FEEDBACK_SUBJECT)}&body=${encodeURIComponent(FEEDBACK_BODY)}`

const contactLinkClass =
  'inline-flex h-9 items-center justify-center gap-2 rounded-md border border-border bg-surface px-3.5 text-sm font-medium text-text transition-colors hover:bg-surface-hover'

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const reloadSeqRef = useRef(0)

  const reload = useCallback(async () => {
    const request = reloadSeqRef.current + 1
    reloadSeqRef.current = request
    try {
      const savedLinks = await savedLinkRepository.list()
      if (request !== reloadSeqRef.current) return
      setData({ savedLinks })
      setLoadError(null)
    } catch {
      if (request !== reloadSeqRef.current) return
      setLoadError('Could not load your workspace from browser storage. Try again.')
    } finally {
      if (request === reloadSeqRef.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
    return () => {
      reloadSeqRef.current += 1
    }
  }, [reload])

  const today = todayLocalDate()

  const jobLinks = useMemo(
    () => (data ? data.savedLinks.filter((link) => link.kind === 'jobPortal') : []),
    [data],
  )

  const coldDmLinks = useMemo(
    () => (data ? data.savedLinks.filter((link) => link.kind === 'coldDm') : []),
    [data],
  )

  

  return (
    <div className="flex flex-col gap-6 xl:relative xl:left-1/2 xl:w-[calc(100vw-4rem)] xl:max-w-[1440px] xl:-translate-x-1/2">
      <PageHeader
        title="Dashboard"
        description="Your saved links and cold DM follow-ups at a glance."
        actions={
          <div className="flex flex-col gap-2 sm:items-end">
            <p className="text-xs text-text-muted">
              Want to add something to this app? Email me or DM me on X.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={GMAIL_COMPOSE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={contactLinkClass}
                title={`Open a Gmail draft to ${FEEDBACK_EMAIL}`}
              >
                <Mail size={15} aria-hidden="true" />
                Email me your idea
              </a>
              <a
                href={X_PROFILE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={contactLinkClass}
                title="Message Piyush on X"
              >
                DM me on X
              </a>
            </div>
          </div>
        }
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface px-4 py-3 text-xs text-text-muted">
        <Bell size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
        <p>
          Follow-up reminders are available: get one browser notification on each day a cold
          DM follow-up is due.{' '}
          <Link
            to="/settings#notifications"
            className="font-medium text-text underline underline-offset-2 hover:text-text-muted"
          >
            Turn reminders on or off in Settings
          </Link>
          .
        </p>
      </div>

      {loadError ? (
        <EmptyState
          title="Could not load the dashboard"
          description={loadError}
          action={
            <Button
              variant="primary"
              onClick={() => {
                setLoading(true)
                void reload()
              }}
            >
              Try again
            </Button>
          }
        />
      ) : loading || !data ? (
        <p role="status" className="py-10 text-center text-sm text-text-muted">
          Loading dashboard…
        </p>
      ) : (
        <>
          <nav
            aria-label="Dashboard section shortcuts"
            className="sticky top-20 z-20 -mx-1 grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-surface/95 p-1.5 shadow-sm backdrop-blur lg:hidden"
          >
            <a
              href="#job-portal-links"
              className="inline-flex h-10 min-w-0 items-center justify-center gap-2 rounded-lg px-2 text-xs font-medium text-text transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <Briefcase size={15} className="shrink-0 text-text-muted" aria-hidden="true" />
              <span className="truncate">Job URLs</span>
              <span className="inline-flex min-w-5 shrink-0 items-center justify-center rounded-md border border-border bg-surface-muted px-1.5 py-0.5 text-[11px] tabular-nums text-text-muted">
                {jobLinks.length}
              </span>
            </a>
            <a
              href="#cold-dm-links"
              className="inline-flex h-10 min-w-0 items-center justify-center gap-2 rounded-lg px-2 text-xs font-medium text-text transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <MessageCircle size={15} className="shrink-0 text-text-muted" aria-hidden="true" />
              <span className="truncate">Cold DM</span>
              <span className="inline-flex min-w-5 shrink-0 items-center justify-center rounded-md border border-border bg-surface-muted px-1.5 py-0.5 text-[11px] tabular-nums text-text-muted">
                {coldDmLinks.length}
              </span>
            </a>
          </nav>
          <div className="grid gap-4 lg:grid-cols-2">
            <SavedLinksSection
              kind="jobPortal"
              items={jobLinks}
              today={today}
              onChanged={reload}
            />
            <SavedLinksSection
              kind="coldDm"
              items={coldDmLinks}
              today={today}
              onChanged={reload}
            />
          </div>
        </>
      )}
    </div>
  )
}
