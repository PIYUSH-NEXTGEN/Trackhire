import { z } from 'zod'
import { format } from 'date-fns'
import { INTERVIEW_TYPES, type ChecklistItem, type Interview, type InterviewType } from '@/types/domain'
import { newId } from '@/lib/id'
import { httpUrlField, normalizeHttpUrl } from '@/lib/url'
import type { CreateInterviewInput } from '@/db/repositories/interviews'

export const DEFAULT_INTERVIEW_CHECKLIST: readonly string[] = [
  'Research company',
  'Review job description',
  'Prepare project explanations',
  'Revise relevant technical concepts',
  'Prepare questions for interviewer',
]

export function defaultInterviewChecklist(): ChecklistItem[] {
  return DEFAULT_INTERVIEW_CHECKLIST.map((label) => ({ id: newId(), label, done: false }))
}

/** Converts an ISO instant to a local datetime-local input value (YYYY-MM-DDTHH:mm). */
export function isoToLocalDateTimeInput(iso: string | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return format(date, "yyyy-MM-dd'T'HH:mm")
}

/** Converts a datetime-local input value to an ISO 8601 UTC instant, or undefined if invalid. */
export function localDateTimeInputToIso(value: string): string | undefined {
  const trimmed = value.trim()
  if (!trimmed) return undefined
  const date = new Date(trimmed)
  if (Number.isNaN(date.getTime())) return undefined
  return date.toISOString()
}

export interface InterviewFormValues {
  applicationId: string
  round: string
  type: InterviewType
  scheduledAt: string
  interviewer: string
  meetingUrl: string
  preparationNotes: string
  questionsAsked: string
  feedback: string
  outcome: string
  checklist: ChecklistItem[]
}

export type InterviewFieldErrors = Partial<Record<keyof InterviewFormValues, string>>

export function emptyInterviewFormValues(): InterviewFormValues {
  return {
    applicationId: '',
    round: 'Round 1',
    type: 'Technical',
    scheduledAt: '',
    interviewer: '',
    meetingUrl: '',
    preparationNotes: '',
    questionsAsked: '',
    feedback: '',
    outcome: '',
    checklist: defaultInterviewChecklist(),
  }
}

export function interviewToFormValues(interview: Interview): InterviewFormValues {
  return {
    applicationId: interview.applicationId,
    round: interview.round,
    type: interview.type,
    scheduledAt: isoToLocalDateTimeInput(interview.scheduledAt),
    interviewer: interview.interviewer ?? '',
    meetingUrl: interview.meetingUrl ?? '',
    preparationNotes: interview.preparationNotes ?? '',
    questionsAsked: interview.questionsAsked ?? '',
    feedback: interview.feedback ?? '',
    outcome: interview.outcome ?? '',
    checklist: interview.checklist.map((item) => ({ ...item })),
  }
}

export const interviewFormSchema = z.object({
  applicationId: z.string().min(1, 'Select an application.'),
  round: z.string().trim().min(1, 'Round is required.').max(100, 'Round is too long.'),
  type: z.enum(INTERVIEW_TYPES),
  scheduledAt: z
    .string()
    .trim()
    .refine((value) => localDateTimeInputToIso(value) !== undefined, {
      message: 'Enter a valid date and time.',
    }),
  interviewer: z.string().trim().max(150, 'Interviewer name is too long.'),
  meetingUrl: httpUrlField,
  preparationNotes: z.string().max(5000, 'Preparation notes are too long.'),
  questionsAsked: z.string().max(5000, 'Questions are too long.'),
  feedback: z.string().max(5000, 'Feedback is too long.'),
  outcome: z.string().trim().max(150, 'Outcome is too long.'),
  checklist: z.array(
    z.object({
      id: z.string(),
      label: z.string().trim().min(1, 'Task text cannot be empty.').max(200, 'Task text is too long.'),
      done: z.boolean(),
    }),
  ),
})

export function validateInterviewForm(
  values: InterviewFormValues,
): { ok: true; values: InterviewFormValues } | { ok: false; errors: InterviewFieldErrors } {
  const result = interviewFormSchema.safeParse(values)
  if (result.success) return { ok: true, values: result.data }
  const fieldErrors = z.flattenError(result.error).fieldErrors
  const errors: InterviewFieldErrors = {}
  for (const [key, messages] of Object.entries(fieldErrors)) {
    const first = messages?.[0]
    if (first) errors[key as keyof InterviewFormValues] = first
  }
  return { ok: false, errors }
}

export function interviewFormToInput(values: InterviewFormValues): CreateInterviewInput {
  const trimmed = (value: string): string | undefined => {
    const text = value.trim()
    return text ? text : undefined
  }
  return {
    applicationId: values.applicationId,
    round: values.round.trim(),
    type: values.type,
    scheduledAt: localDateTimeInputToIso(values.scheduledAt) ?? '',
    interviewer: trimmed(values.interviewer),
    meetingUrl: normalizeHttpUrl(values.meetingUrl),
    preparationNotes: trimmed(values.preparationNotes),
    questionsAsked: trimmed(values.questionsAsked),
    feedback: trimmed(values.feedback),
    outcome: trimmed(values.outcome),
    checklist: values.checklist.map((item) => ({
      id: item.id,
      label: item.label.trim(),
      done: item.done,
    })),
  }
}
