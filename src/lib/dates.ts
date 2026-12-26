import { format } from 'date-fns'
import type { ISODate, ISODateTime } from '@/types/domain'

/** Current instant as an ISO 8601 UTC string. */
export function nowIso(): ISODateTime {
  return new Date().toISOString()
}

/** Local calendar date as YYYY-MM-DD. */
export function toLocalDate(date: Date): ISODate {
  return format(date, 'yyyy-MM-dd')
}

/** Today's local calendar date as YYYY-MM-DD. */
export function todayLocalDate(): ISODate {
  return toLocalDate(new Date())
}

/** Parses a YYYY-MM-DD calendar date into a local Date at midnight. */
export function fromLocalDate(value: ISODate): Date {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/

export function isDateOnly(value: string): boolean {
  if (!DATE_ONLY_RE.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d
}
