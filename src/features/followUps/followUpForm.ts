import { z } from 'zod'
import { isDateOnly, todayLocalDate } from '@/lib/dates'
import type { FollowUp } from '@/types/domain'

export interface FollowUpFormValues {
  title: string
  dueAt: string
  applicationId: string
  outreachId: string
  notes: string
}

export type FollowUpFieldErrors = Partial<Record<keyof FollowUpFormValues, string>>

export function emptyFollowUpFormValues(): FollowUpFormValues {
  return {
    title: '',
    dueAt: todayLocalDate(),
    applicationId: '',
    outreachId: '',
    notes: '',
  }
}

export function followUpToFormValues(followUp: FollowUp): FollowUpFormValues {
  return {
    title: followUp.title,
    dueAt: followUp.dueAt,
    applicationId: followUp.applicationId ?? '',
    outreachId: followUp.outreachId ?? '',
    notes: followUp.notes ?? '',
  }
}

export const followUpFormSchema = z.object({
  title: z.string().trim().min(1, 'Title is required.').max(200, 'Title is too long.'),
  dueAt: z
    .string()
    .trim()
    .refine((value) => isDateOnly(value), { message: 'Enter a valid due date.' }),
  applicationId: z.string(),
  outreachId: z.string(),
  notes: z.string().max(5000, 'Notes are too long.'),
})

export function validateFollowUpForm(
  values: FollowUpFormValues,
): { ok: true; values: FollowUpFormValues } | { ok: false; errors: FollowUpFieldErrors } {
  const result = followUpFormSchema.safeParse(values)
  if (result.success) return { ok: true, values: result.data }
  const fieldErrors = z.flattenError(result.error).fieldErrors
  const errors: FollowUpFieldErrors = {}
  for (const [key, messages] of Object.entries(fieldErrors)) {
    const first = messages?.[0]
    if (first) errors[key as keyof FollowUpFormValues] = first
  }
  return { ok: false, errors }
}

export function followUpFormToInput(values: FollowUpFormValues) {
  const trimmed = (value: string): string | undefined => {
    const text = value.trim()
    return text ? text : undefined
  }
  return {
    title: values.title.trim(),
    dueAt: values.dueAt.trim(),
    applicationId: trimmed(values.applicationId),
    outreachId: trimmed(values.outreachId),
    notes: trimmed(values.notes),
  }
}
