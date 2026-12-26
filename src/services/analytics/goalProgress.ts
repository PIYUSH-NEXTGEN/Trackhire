import { format, startOfWeek, subDays } from 'date-fns'
import type {
  Application,
  Goal,
  GoalActivityType,
  GoalPeriod,
  ISODate,
  Outreach,
} from '@/types/domain'
import { fromLocalDate } from '@/lib/dates'
import { isOutreachSentStatus } from '@/constants/outreach'

export const GOAL_ACTIVITY_OPTIONS: { value: GoalActivityType; label: string }[] = [
  { value: 'application', label: 'Applications' },
  { value: 'cold_email', label: 'Cold emails' },
  { value: 'linkedin_dm', label: 'LinkedIn DMs' },
  { value: 'outreach', label: 'All outreach' },
]

export interface GoalActivityData {
  applications: Application[]
  outreach: Outreach[]
}

/**
 * Date range for a goal period, inclusive.
 * Daily = today only. Weekly = Monday of the current week through today.
 */
export function goalPeriodRange(
  period: GoalPeriod,
  today: ISODate,
): { start: ISODate; end: ISODate } {
  if (period === 'daily') return { start: today, end: today }
  const monday = startOfWeek(fromLocalDate(today), { weekStartsOn: 1 })
  return { start: format(monday, 'yyyy-MM-dd'), end: today }
}

/** Counts activity for a goal type inside [start, end]. Definitions match the metrics in dashboardMetrics. */
export function countGoalActivity(
  activityType: GoalActivityType,
  data: GoalActivityData,
  start: ISODate,
  end: ISODate,
): number {
  if (activityType === 'application') {
    return data.applications.filter(
      (application) =>
        application.status !== 'Interested' &&
        application.applicationDate >= start &&
        application.applicationDate <= end,
    ).length
  }
  return data.outreach.filter((record) => {
    if (!isOutreachSentStatus(record.responseStatus)) return false
    if (!record.sentAt || record.sentAt < start || record.sentAt > end) return false
    if (activityType === 'cold_email') return record.type === 'Cold Email'
    if (activityType === 'linkedin_dm') return record.type === 'LinkedIn DM'
    return true
  }).length
}

/**
 * Consecutive days with job-search activity, ending today.
 * A day counts when an application is submitted (status is not Interested) or
 * outreach is sent. If today has no activity yet, the streak still counts from
 * yesterday so the user is not penalized early in the day.
 */
export function computeActivityStreak(data: GoalActivityData, today: ISODate): number {
  const activeDates = new Set<ISODate>()
  for (const application of data.applications) {
    if (application.status !== 'Interested') activeDates.add(application.applicationDate)
  }
  for (const record of data.outreach) {
    if (isOutreachSentStatus(record.responseStatus) && record.sentAt) {
      activeDates.add(record.sentAt)
    }
  }

  const hasActivity = (date: Date) => activeDates.has(format(date, 'yyyy-MM-dd'))
  const todayDate = fromLocalDate(today)
  let cursor = hasActivity(todayDate) ? todayDate : subDays(todayDate, 1)
  if (!hasActivity(cursor)) return 0

  let streak = 0
  while (hasActivity(cursor)) {
    streak += 1
    cursor = subDays(cursor, 1)
  }
  return streak
}

export interface GoalProgress {
  goal: Goal
  /** Activity count in the current period. */
  count: number
  /** 0..100, capped at 100. */
  percent: number
  completed: boolean
}

export function computeGoalProgress(
  goals: Goal[],
  data: GoalActivityData,
  today: ISODate,
): GoalProgress[] {
  return goals.map((goal) => {
    const { start, end } = goalPeriodRange(goal.period, today)
    const count = countGoalActivity(goal.activityType, data, start, end)
    const safeTarget = goal.target > 0 ? goal.target : 1
    return {
      goal,
      count,
      percent: Math.min(100, Math.round((count / safeTarget) * 100)),
      completed: count >= goal.target,
    }
  })
}
