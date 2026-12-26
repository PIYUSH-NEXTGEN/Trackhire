import { z } from 'zod'
import type { Goal, GoalActivityType } from '@/types/domain'

export interface GoalFormValues {
  activityType: GoalActivityType
  target: string
  period: Goal['period']
  enabled: boolean
}

export type GoalFieldErrors = Partial<Record<keyof GoalFormValues, string>>

export function emptyGoalFormValues(): GoalFormValues {
  return { activityType: 'application', target: '5', period: 'daily', enabled: true }
}

export function goalToFormValues(goal: Goal): GoalFormValues {
  return {
    activityType: goal.activityType,
    target: String(goal.target),
    period: goal.period,
    enabled: goal.enabled,
  }
}

export const goalFormSchema = z.object({
  activityType: z.enum(['application', 'cold_email', 'linkedin_dm', 'outreach']),
  target: z
    .string()
    .trim()
    .refine((value) => /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 10000, {
      message: 'Enter a whole number from 1 to 10000.',
    }),
  period: z.enum(['daily', 'weekly']),
  enabled: z.boolean(),
})

export function validateGoalForm(
  values: GoalFormValues,
): { ok: true; values: GoalFormValues } | { ok: false; errors: GoalFieldErrors } {
  const result = goalFormSchema.safeParse(values)
  if (result.success) return { ok: true, values: result.data }
  const fieldErrors = z.flattenError(result.error).fieldErrors
  const errors: GoalFieldErrors = {}
  for (const [key, messages] of Object.entries(fieldErrors)) {
    const first = messages?.[0]
    if (first) errors[key as keyof GoalFormValues] = first
  }
  return { ok: false, errors }
}

export function goalFormToInput(values: GoalFormValues) {
  return {
    activityType: values.activityType,
    target: Number(values.target),
    period: values.period,
    enabled: values.enabled,
  }
}
