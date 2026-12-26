import { useCallback, useEffect, useMemo, useState } from 'react'
import { format } from 'date-fns'
import { Activity, Search } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import {
  ACTIVITY_ENTITY_TYPES,
  type ActivityEntityType,
  type ActivityEvent,
} from '@/types/domain'
import { activityEventRepository } from '@/db/repositories/activityEvents'
import { toLocalDate } from '@/lib/dates'
import { formatDateOnly } from '@/lib/format'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'

const PAGE_SIZE = 50

const ENTITY_LABELS: Record<ActivityEntityType, string> = {
  application: 'Application',
  outreach: 'Outreach',
  interview: 'Interview',
  followUp: 'Follow-up',
  contact: 'Contact',
  company: 'Company',
  goal: 'Goal',
  resumeVersion: 'Resume version',
}

export function ActivityPage() {
  const [events, setEvents] = useState<ActivityEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search)
  const [entityFilter, setEntityFilter] = useState<'' | ActivityEntityType>('')
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)

  const reload = useCallback(async () => {
    try {
      const list = await activityEventRepository.listAllSorted()
      setEvents(list)
      setLoadError(null)
    } catch {
      setLoadError('Could not load activity history from browser storage. Try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  useEffect(() => {
    setVisibleCount(PAGE_SIZE)
  }, [debouncedSearch, entityFilter])

  const filtered = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase()
    return events.filter((event) => {
      if (entityFilter && event.entityType !== entityFilter) return false
      if (!query) return true
      return [event.description, event.eventType, ENTITY_LABELS[event.entityType]]
        .join(' ')
        .toLowerCase()
        .includes(query)
    })
  }, [events, debouncedSearch, entityFilter])

  const visibleEvents = filtered.slice(0, visibleCount)

  const groupedByDate = useMemo(() => {
    const groups: { date: string; events: ActivityEvent[] }[] = []
    for (const event of visibleEvents) {
      const date = toLocalDate(new Date(event.occurredAt))
      const last = groups[groups.length - 1]
      if (last && last.date === date) {
        last.events.push(event)
      } else {
        groups.push({ date, events: [event] })
      }
    }
    return groups
  }, [visibleEvents])

  const hasFilters = Boolean(debouncedSearch.trim() || entityFilter)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Activity"
        description="Chronological history of your job search events."
      />

      {loadError ? (
        <EmptyState
          title="Could not load activity"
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
          Loading activity…
        </p>
      ) : events.length === 0 ? (
        <EmptyState
          icon={<Activity size={28} aria-hidden="true" />}
          title="No activity yet"
          description="Mirai adds an event here when you create applications, send outreach, change statuses, schedule interviews, or complete follow-ups."
        />
      ) : (
        <>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search
                size={15}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-text-subtle"
              />
              <Input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search activity…"
                aria-label="Search activity"
                className="pl-8"
              />
            </div>
            <Select
              value={entityFilter}
              aria-label="Filter by record type"
              onChange={(event) => setEntityFilter(event.target.value as '' | ActivityEntityType)}
              className="sm:w-52"
            >
              <option value="">All record types</option>
              {ACTIVITY_ENTITY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {ENTITY_LABELS[type]}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex items-center justify-between text-xs text-text-muted">
            <p>
              Showing {visibleEvents.length} of {filtered.length} event
              {filtered.length === 1 ? '' : 's'}
              {hasFilters ? ` (${events.length} total)` : ''}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setEntityFilter('')
                }}
                className="font-medium text-accent hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="No activity matches your filters"
              description="Try a different search or clear the filters."
              action={
                <Button
                  onClick={() => {
                    setSearch('')
                    setEntityFilter('')
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <>
              <ol className="flex flex-col gap-6">
                {groupedByDate.map((group) => (
                  <li key={group.date}>
                    <h2 className="text-xs font-semibold text-text-subtle">
                      {formatDateOnly(group.date)}
                    </h2>
                    <ul className="mt-2 divide-y divide-border rounded-lg border border-border bg-surface">
                      {group.events.map((event) => (
                        <li key={event.id} className="flex items-start gap-3 px-4 py-3">
                          <span className="w-14 shrink-0 pt-0.5 text-xs text-text-subtle">
                            {format(new Date(event.occurredAt), 'h:mm a')}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm text-text">{event.description}</p>
                            <Badge className="mt-1.5">{ENTITY_LABELS[event.entityType]}</Badge>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>

              {visibleEvents.length < filtered.length && (
                <div className="flex justify-center">
                  <Button onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}>
                    Show more
                  </Button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
