import { useId, useMemo, useState } from 'react'
import { addMonths, format, isSameMonth, startOfMonth, subMonths } from 'date-fns'
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MessageCircle,
} from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { fromLocalDate, toLocalDate } from '@/lib/dates'
import { describeLink } from '@/lib/links'
import { formatDateOnly } from '@/lib/format'
import {
  buildMonthCells,
  getColdDmFollowUps,
  groupColdDmByDate,
  type DatedColdDm,
} from '@/lib/coldDmCalendar'
import type { ISODate, SavedLink } from '@/types/domain'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

function statusOf(dueDate: ISODate, today: ISODate): 'overdue' | 'today' | 'upcoming' {
  if (dueDate < today) return 'overdue'
  if (dueDate === today) return 'today'
  return 'upcoming'
}

const chipTone: Record<'overdue' | 'today' | 'upcoming', string> = {
  overdue: 'bg-danger-soft text-danger',
  today: 'bg-warning-soft text-warning',
  upcoming: 'bg-surface-muted text-text-muted',
}

const dotTone: Record<'overdue' | 'today' | 'upcoming', string> = {
  overdue: 'bg-danger',
  today: 'bg-warning',
  upcoming: 'bg-text-subtle',
}

export interface ColdDmCalendarProps {
  links: SavedLink[]
  today: ISODate
  onToggleFollowUpDone?: (link: SavedLink) => Promise<void> | void
}

export function ColdDmCalendar({ links, today, onToggleFollowUpDone }: ColdDmCalendarProps) {
  const headingId = useId()
  const todayDate = fromLocalDate(today)

  const [viewMonth, setViewMonth] = useState(() => startOfMonth(todayDate))
  const [selectedDate, setSelectedDate] = useState<ISODate | null>(today)
  const [markingDoneId, setMarkingDoneId] = useState<string | null>(null)

  const followUps = useMemo(() => getColdDmFollowUps(links), [links])
  const byDate = useMemo(() => groupColdDmByDate(followUps), [followUps])

  const year = viewMonth.getFullYear()
  const monthIndex = viewMonth.getMonth()
  const cells = useMemo(() => buildMonthCells(year, monthIndex), [year, monthIndex])

  const selectedItems = selectedDate ? (byDate.get(selectedDate) ?? []) : []

  function goToMonth(next: Date) {
    setViewMonth(startOfMonth(next))
    setSelectedDate(isSameMonth(next, todayDate) ? today : null)
  }

  function selectDate(date: ISODate) {
    const target = fromLocalDate(date)
    if (!isSameMonth(target, viewMonth)) setViewMonth(startOfMonth(target))
    setSelectedDate(date)
  }

  return (
    <section
      aria-labelledby={headingId}
      className="overflow-hidden rounded-xl border border-border bg-surface transition-colors hover:border-border-strong/70"
    >
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-accent-soft text-accent"
          >
            <CalendarDays size={16} strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <h2 id={headingId} className="text-sm font-semibold tracking-tight text-text">
              Cold DM follow-ups
            </h2>
            <p className="mt-0.5 text-xs text-text-muted">
              Pick a date to see which cold DM chats to reply to.
            </p>
          </div>
        </div>
        <Badge
          aria-label={`${followUps.length} cold DM ${followUps.length === 1 ? 'follow-up' : 'follow-ups'}`}
          className="shrink-0 tabular-nums"
        >
          {followUps.length}
        </Badge>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 px-4">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => goToMonth(subMonths(viewMonth, 1))}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface-hover hover:text-text"
            aria-label="Previous month"
            title="Previous month"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <h3
            aria-live="polite"
            className="min-w-[8.5rem] text-center text-sm font-semibold tabular-nums text-text"
          >
            {format(viewMonth, 'MMMM yyyy')}
          </h3>
          <button
            type="button"
            onClick={() => goToMonth(addMonths(viewMonth, 1))}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface-hover hover:text-text"
            aria-label="Next month"
            title="Next month"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setViewMonth(startOfMonth(todayDate))
            setSelectedDate(today)
          }}
        >
          Today
        </Button>
      </div>

      <div className="mt-3 px-4">
        <div
          aria-hidden="true"
          className="grid grid-cols-7 gap-1 pb-1 text-center text-[11px] font-medium text-text-subtle sm:gap-1.5"
        >
          {WEEKDAYS.map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5" role="group" aria-label="Calendar dates">
          {cells.map((cell) => {
            const dayItems = cell.inMonth ? (byDate.get(cell.date) ?? []) : []
            const isToday = cell.date === today
            const isSelected = cell.date === selectedDate
            const dayNumber = Number(cell.date.slice(8, 10))
            const dateLabel = format(fromLocalDate(cell.date), 'EEEE, MMMM d, yyyy')
            const status = statusOf(cell.date, today)

            return (
              <div
                key={cell.date}
                className={cn(
                  'relative min-h-[3.75rem] rounded-lg border transition-colors sm:min-h-[5.5rem]',
                  cell.inMonth
                    ? 'border-border bg-surface hover:bg-surface-hover/50'
                    : 'border-transparent bg-transparent',
                  isSelected && 'border-accent bg-accent-soft/40 hover:bg-accent-soft/40',
                )}
              >
                <button
                  type="button"
                  onClick={() => selectDate(cell.date)}
                  aria-label={
                    dayItems.length > 0
                      ? `${dateLabel}, ${dayItems.length} cold DM ${dayItems.length === 1 ? 'follow-up' : 'follow-ups'}`
                      : dateLabel
                  }
                  aria-pressed={isSelected}
                  className="absolute inset-0 z-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                />
                <div className="pointer-events-none relative flex h-full flex-col p-1 sm:p-1.5">
                  <span
                    className={cn(
                      'inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-medium tabular-nums',
                      isToday
                        ? 'bg-accent text-accent-text'
                        : cell.inMonth
                          ? 'text-text'
                          : 'text-text-subtle/70',
                    )}
                  >
                    {dayNumber}
                  </span>

                  {dayItems.length > 0 && (
                    <>
                      <div className="mt-1 hidden min-w-0 flex-col gap-0.5 sm:flex">
                        {dayItems.slice(0, 2).map((item) => {
                          const { host } = describeLink(item.link.url)
                          return (
                            <a
                              key={item.link.id}
                              href={item.link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Open ${host} chat`}
                              className={cn(
                                'pointer-events-auto truncate rounded px-1 py-0.5 text-[10px] font-medium leading-tight transition-opacity hover:opacity-80 hover:underline',
                                chipTone[status],
                              )}
                            >
                              {host}
                            </a>
                          )
                        })}
                        {dayItems.length > 2 && (
                          <span className="px-1 text-[10px] leading-tight text-text-subtle">
                            +{dayItems.length - 2} more
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-0.5 sm:hidden">
                        {dayItems.slice(0, 3).map((item) => (
                          <span
                            key={item.link.id}
                            aria-hidden="true"
                            className={cn('h-1.5 w-1.5 rounded-full', dotTone[status])}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="mt-4 border-t border-border px-4 py-4">
        {selectedDate === null ? (
          <p className="text-sm text-text-muted">
            Select a date to see which cold DM chats to follow up on that day.
          </p>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-text">
                {format(fromLocalDate(selectedDate), 'EEEE, MMMM d, yyyy')}
              </h3>
              {selectedItems.length > 0 && (
                <Badge className="shrink-0 tabular-nums">
                  {selectedItems.length} to reply
                </Badge>
              )}
            </div>

            {selectedItems.length === 0 ? (
              <p className="mt-2 flex items-center gap-2 text-sm text-text-muted">
                <MessageCircle size={15} aria-hidden="true" className="shrink-0 text-text-subtle" />
                No cold DM follow-ups on this date.
              </p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2">
                {selectedItems.map((item) => (
                  <SelectedDayRow
                    key={item.link.id}
                    item={item}
                    today={today}
                    markingDone={markingDoneId === item.link.id}
                    onMarkDone={
                      onToggleFollowUpDone
                        ? async () => {
                            setMarkingDoneId(item.link.id)
                            try {
                              await onToggleFollowUpDone(item.link)
                            } finally {
                              setMarkingDoneId(null)
                            }
                          }
                        : undefined
                    }
                  />
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </section>
  )
}

function SelectedDayRow({
  item,
  today,
  markingDone,
  onMarkDone,
}: {
  item: DatedColdDm
  today: ISODate
  markingDone?: boolean
  onMarkDone?: () => Promise<void> | void
}) {
  const { link, dueDate } = item
  const { host, path } = describeLink(link.url)
  const status = statusOf(dueDate, today)
  const created = new Date(link.createdAt)
  const savedDate = Number.isNaN(created.getTime()) ? '—' : formatDateOnly(toLocalDate(created))
  const days = link.followUpDays ?? 0

  return (
    <li className="animate-link-in flex items-start justify-between gap-3 rounded-lg border border-border bg-surface-muted/30 px-3 py-2.5 transition-colors hover:bg-surface-hover/60">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="truncate text-sm font-medium text-text decoration-text-subtle underline-offset-2 hover:underline"
          >
            {host}
          </a>
          {status === 'overdue' && (
            <Badge tone="danger" className="px-1.5 py-0 text-[11px]">
              Overdue
            </Badge>
          )}
          {status === 'today' && (
            <Badge tone="warning" className="px-1.5 py-0 text-[11px]">
              Due today
            </Badge>
          )}
          {status === 'upcoming' && (
            <Badge className="px-1.5 py-0 text-[11px]">
              Upcoming
            </Badge>
          )}
        </div>
        <p className="truncate text-xs text-text-subtle">{path || link.url}</p>
        <p className="mt-0.5 text-xs text-text-muted">
          Saved {savedDate} · Follow up after {days} {days === 1 ? 'day' : 'days'}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {onMarkDone && (
          <button
            type="button"
            onClick={() => void onMarkDone()}
            disabled={markingDone}
            className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-success transition-colors hover:bg-success-soft disabled:cursor-not-allowed disabled:opacity-50"
            aria-label={`Mark ${host} follow-up as done`}
            title="Mark follow-up as done"
          >
            <Check size={13} aria-hidden="true" />
            Done
          </button>
        )}
        <a
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-text transition-colors hover:bg-surface-hover"
          aria-label={`Open chat with ${host}`}
        >
          <ExternalLink size={13} aria-hidden="true" />
          Open chat
        </a>
      </div>
    </li>
  )
}
