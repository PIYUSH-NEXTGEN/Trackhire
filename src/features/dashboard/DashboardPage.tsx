import { useCallback, useEffect, useMemo, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import type { SavedLink } from '@/types/domain'
import { savedLinkRepository } from '@/db/repositories/savedLinks'
import { todayLocalDate } from '@/lib/dates'
import {
  loadSearchCounts,
  SEARCH_COUNTS_STORAGE_KEY,
  type SearchCounts,
} from '@/features/landing/searchCounts'
import { SavedLinksSection } from '@/features/dashboard/SavedLinksSection'

interface DashboardData {
  savedLinks: SavedLink[]
}

function StatTile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-3">
      <p className="text-xs text-text-muted">{label}</p>
      <p className="mt-1 text-xl font-semibold tracking-tight text-text">{value}</p>
    </div>
  )
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [counts, setCounts] = useState<SearchCounts>(() => loadSearchCounts())

  const reload = useCallback(async () => {
    try {
      const savedLinks = await savedLinkRepository.list()
      setData({ savedLinks })
      setLoadError(null)
    } catch {
      setLoadError('Could not load your workspace from browser storage. Try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === SEARCH_COUNTS_STORAGE_KEY) {
        setCounts(loadSearchCounts())
      }
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  const today = todayLocalDate()

  const jobLinks = useMemo(
    () => (data ? data.savedLinks.filter((link) => link.kind === 'jobPortal') : []),
    [data],
  )

  const coldDmLinks = useMemo(
    () => (data ? data.savedLinks.filter((link) => link.kind === 'coldDm') : []),
    [data],
  )

  const hasAnyData = Boolean(
    data &&
      (data.savedLinks.length > 0 || Object.values(counts).some((value) => value > 0)),
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Dashboard"
        description="Your job search totals, saved links, and cold DM follow-ups at a glance."
      />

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
          {!hasAnyData && (
            <EmptyState
              icon={<Sparkles size={28} aria-hidden="true" />}
              title="Your job search starts here"
              description="Paste a job link or a cold DM link below. Set follow-up days on a cold DM link to track it on the Calendar. Update your counts on the Home page."
            />
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <SavedLinksSection
              kind="jobPortal"
              items={jobLinks}
              today={today}
              onChanged={() => void reload()}
            />
            <SavedLinksSection
              kind="coldDm"
              items={coldDmLinks}
              today={today}
              onChanged={() => void reload()}
            />
          </div>

          {hasAnyData && (
            <section
              aria-label="Statistics"
              className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
            >
              <StatTile label="Jobs applied" value={counts.applied} />
              <StatTile label="Cold DMs & emails" value={counts.outreach} />
              <StatTile label="People replied" value={counts.replied} />
              <StatTile label="Interviews" value={counts.interviews} />
              <StatTile label="Rejected" value={counts.rejected} />
              <StatTile label="Offers" value={counts.offers} />
            </section>
          )}
        </>
      )}
    </div>
  )
}
