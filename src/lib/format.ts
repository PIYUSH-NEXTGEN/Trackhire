import { format } from 'date-fns'
import { isDateOnly } from '@/lib/dates'

/** Formats a YYYY-MM-DD calendar date for display without timezone shifts. */
export function formatDateOnly(value: string | undefined): string {
  if (!value) return '—'
  if (!isDateOnly(value)) return value
  const [y, m, d] = value.split('-').map(Number)
  return format(new Date(y, m - 1, d), 'MMM d, yyyy')
}

/** Formats an ISO instant in the user's local timezone. */
export function formatDateTime(value: string | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return format(date, 'MMM d, yyyy, h:mm a')
}

export function formatSalary(amount: number | undefined, currency: string | undefined): string {
  if (amount === undefined || amount === null) return '—'
  if (currency) {
    try {
      return new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency,
        maximumFractionDigits: 0,
      }).format(amount)
    } catch {
      // Unknown currency code; fall through to plain formatting.
    }
  }
  return new Intl.NumberFormat().format(amount)
}
