import { addDays, endOfMonth, endOfWeek, startOfMonth, startOfWeek } from 'date-fns'
import { toLocalDate } from '@/lib/dates'
import { followUpDateFrom } from '@/lib/links'
import type { ISODate, SavedLink } from '@/types/domain'

export interface DatedColdDm {
  link: SavedLink
  dueDate: ISODate
}

/** Cold DM links that have a follow-up day count, with their follow-up date. */
export function getColdDmFollowUps(links: SavedLink[]): DatedColdDm[] {
  const items: DatedColdDm[] = []
  for (const link of links) {
    if (link.kind !== 'coldDm' || link.followUpDone) continue
    const dueDate = followUpDateFrom(link.createdAt, link.followUpDays)
    if (dueDate) items.push({ link, dueDate })
  }
  return items
}

/** Groups cold DM follow-ups by their follow-up calendar date. */
export function groupColdDmByDate(items: DatedColdDm[]): Map<ISODate, DatedColdDm[]> {
  const map = new Map<ISODate, DatedColdDm[]>()
  for (const item of items) {
    const list = map.get(item.dueDate)
    if (list) list.push(item)
    else map.set(item.dueDate, [item])
  }
  return map
}

export interface MonthCell {
  date: ISODate
  inMonth: boolean
}

/**
 * Calendar days for a month, from Monday of the first week to Sunday of the
 * last week, so every week has 7 cells.
 */
export function buildMonthCells(year: number, monthIndex: number): MonthCell[] {
  const first = new Date(year, monthIndex, 1)
  const start = startOfWeek(startOfMonth(first), { weekStartsOn: 1 })
  const end = endOfWeek(endOfMonth(first), { weekStartsOn: 1 })
  const cells: MonthCell[] = []
  for (let day = start; day <= end; day = addDays(day, 1)) {
    cells.push({
      date: toLocalDate(day),
      inMonth: day.getFullYear() === year && day.getMonth() === monthIndex,
    })
  }
  return cells
}
