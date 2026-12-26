import { addDays, format, startOfWeek, subDays } from 'date-fns'
import type { Application, ISODate, Interview, Outreach } from '@/types/domain'
import { fromLocalDate, toLocalDate } from '@/lib/dates'
import { isOutreachSentStatus } from '@/constants/outreach'

export type HeatmapLevel = 0 | 1 | 2 | 3 | 4

export interface HeatmapDay {
  date: ISODate
  count: number
  level: HeatmapLevel
  /** False for days after today (the last week is partial). */
  inRange: boolean
}

export interface Heatmap {
  /** Columns of 7 days, Monday to Sunday. */
  weeks: HeatmapDay[][]
  maxCount: number
  total: number
}

/**
 * Builds a contribution-style heatmap for the given activity dates.
 * Covers `weeksCount` Monday-to-Sunday weeks ending with the week of `today`.
 * Counts only dates on or before today. Levels 1..4 scale with the max daily count.
 */
export function buildHeatmap(values: ISODate[], today: ISODate, weeksCount = 53): Heatmap {
  const end = fromLocalDate(today)
  const start = startOfWeek(subDays(end, (weeksCount - 1) * 7), { weekStartsOn: 1 })
  const startIso = format(start, 'yyyy-MM-dd')

  const counts = new Map<ISODate, number>()
  for (const value of values) {
    if (!value || value > today || value < startIso) continue
    counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  const maxCount = counts.size === 0 ? 0 : Math.max(...counts.values())

  const weeks: HeatmapDay[][] = []
  let total = 0
  for (let w = 0; w < weeksCount; w += 1) {
    const week: HeatmapDay[] = []
    for (let d = 0; d < 7; d += 1) {
      const date = addDays(start, w * 7 + d)
      const iso = format(date, 'yyyy-MM-dd')
      const inRange = iso <= today
      const count = inRange ? (counts.get(iso) ?? 0) : 0
      if (inRange) total += count
      const level = (
        count === 0 || maxCount === 0
          ? 0
          : Math.min(4, Math.max(1, Math.ceil((count / maxCount) * 4)))
      ) as HeatmapLevel
      week.push({ date: iso, count, level, inRange })
    }
    weeks.push(week)
  }

  return { weeks, maxCount, total }
}

export type HeatmapCategory = 'applications' | 'coldEmails' | 'coldDms' | 'interviews'

export const HEATMAP_CATEGORIES: { value: HeatmapCategory; label: string; unit: string }[] = [
  { value: 'applications', label: 'Applications', unit: 'application' },
  { value: 'coldEmails', label: 'Cold emails', unit: 'cold email' },
  { value: 'coldDms', label: 'Cold DMs', unit: 'cold dm' },
  { value: 'interviews', label: 'Interviews', unit: 'interview' },
]

/**
 * Collects activity dates for a heatmap category.
 * - applications: submitted applications (status is not Interested) by applicationDate.
 * - coldEmails / coldDms: sent outreach of that type by sentAt.
 * - interviews: interviews scheduled on or before today, by local date of scheduledAt.
 */
export function collectHeatmapDates(
  category: HeatmapCategory,
  data: { applications: Application[]; outreach: Outreach[]; interviews: Interview[] },
  today: ISODate,
): ISODate[] {
  switch (category) {
    case 'applications':
      return data.applications
        .filter((application) => application.status !== 'Interested')
        .map((application) => application.applicationDate)
    case 'coldEmails':
      return data.outreach
        .filter((record) => record.type === 'Cold Email' && isOutreachSentStatus(record.responseStatus))
        .map((record) => record.sentAt)
        .filter((date): date is ISODate => Boolean(date))
    case 'coldDms':
      return data.outreach
        .filter((record) => record.type === 'LinkedIn DM' && isOutreachSentStatus(record.responseStatus))
        .map((record) => record.sentAt)
        .filter((date): date is ISODate => Boolean(date))
    case 'interviews':
      return data.interviews
        .map((interview) => toLocalDate(new Date(interview.scheduledAt)))
        .filter((date) => date <= today)
  }
}
