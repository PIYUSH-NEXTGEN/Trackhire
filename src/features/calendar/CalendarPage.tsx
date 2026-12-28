import { useCallback, useEffect, useRef, useState } from 'react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import type { SavedLink } from '@/types/domain'
import { savedLinkRepository } from '@/db/repositories/savedLinks'
import { todayLocalDate } from '@/lib/dates'
import { ColdDmCalendar } from '@/features/calendar/ColdDmCalendar'

export function CalendarPage() {
  const [coldDmLinks, setColdDmLinks] = useState<SavedLink[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const reloadSeqRef = useRef(0)

  const reload = useCallback(async () => {
    const request = reloadSeqRef.current + 1
    reloadSeqRef.current = request
    try {
      const links = await savedLinkRepository.list('coldDm')
      if (request !== reloadSeqRef.current) return
      setColdDmLinks(links)
      setLoadError(null)
    } catch {
      if (request !== reloadSeqRef.current) return
      setLoadError('Could not load your calendar from browser storage. Try again.')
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

  async function handleToggleDone(link: SavedLink) {
    try {
      await savedLinkRepository.setFollowUpDone(link.id, !link.followUpDone)
      await reload()
    } catch {
      setLoadError('Could not update the follow-up. Try again.')
    }
  }

  const today = todayLocalDate()

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Calendar"
        description="Track your cold DM follow-ups by date. It shows whom to reply to each day."
      />

      {loadError ? (
        <EmptyState
          title="Could not load the calendar"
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
      ) : loading ? (
        <p role="status" className="py-10 text-center text-sm text-text-muted">
          Loading calendar…
        </p>
      ) : (
        <ColdDmCalendar
          links={coldDmLinks}
          today={today}
          onToggleFollowUpDone={handleToggleDone}
        />
      )}
    </div>
  )
}
