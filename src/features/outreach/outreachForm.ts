import { z } from 'zod'
import { OUTREACH_TYPES, RESPONSE_STATUSES, type Outreach, type ResponseStatus } from '@/types/domain'
import { isDateOnly, todayLocalDate } from '@/lib/dates'
import type { CreateOutreachInput } from '@/db/repositories/outreach'
import { NEW_COMPANY } from '@/features/applications/applicationForm'

export interface OutreachFormValues {
  companyId: string
  newCompanyName: string
  contactId: string
  applicationId: string
  type: Outreach['type']
  sentAt: string
  subject: string
  messageNotes: string
  responseStatus: ResponseStatus
  respondedAt: string
  followUpDate: string
}

export type OutreachFieldErrors = Partial<Record<keyof OutreachFormValues, string>>

export function emptyOutreachFormValues(): OutreachFormValues {
  return {
    companyId: '',
    newCompanyName: '',
    contactId: '',
    applicationId: '',
    type: 'Cold Email',
    sentAt: todayLocalDate(),
    subject: '',
    messageNotes: '',
    responseStatus: 'Sent',
    respondedAt: '',
    followUpDate: '',
  }
}

export function outreachToFormValues(outreach: Outreach): OutreachFormValues {
  return {
    companyId: outreach.companyId,
    newCompanyName: '',
    contactId: outreach.contactId ?? '',
    applicationId: outreach.applicationId ?? '',
    type: outreach.type,
    sentAt: outreach.sentAt ?? '',
    subject: outreach.subject ?? '',
    messageNotes: outreach.messageNotes ?? '',
    responseStatus: outreach.responseStatus,
    respondedAt: outreach.respondedAt ?? '',
    followUpDate: outreach.followUpDate ?? '',
  }
}

const dateField = (label: string) =>
  z
    .string()
    .trim()
    .refine((value) => value === '' || isDateOnly(value), {
      message: `Enter a valid ${label} date.`,
    })

export const outreachFormSchema = z
  .object({
    companyId: z.string().min(1, 'Select a company.'),
    newCompanyName: z.string().trim().max(120, 'Company name is too long.'),
    contactId: z.string(),
    applicationId: z.string(),
    type: z.enum(OUTREACH_TYPES),
    sentAt: dateField('sent'),
    subject: z.string().trim().max(200, 'Subject is too long.'),
    messageNotes: z.string().max(5000, 'Message notes are too long.'),
    responseStatus: z.enum(RESPONSE_STATUSES),
    respondedAt: dateField('reply'),
    followUpDate: dateField('follow-up'),
  })
  .superRefine((values, ctx) => {
    if (values.companyId === NEW_COMPANY && !values.newCompanyName.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['newCompanyName'],
        message: 'Enter the company name.',
      })
    }
    if (values.responseStatus !== 'Not Sent' && !values.sentAt) {
      ctx.addIssue({
        code: 'custom',
        path: ['sentAt'],
        message: 'Add the date you sent this.',
      })
    }
  })

export function validateOutreachForm(
  values: OutreachFormValues,
): { ok: true; values: OutreachFormValues } | { ok: false; errors: OutreachFieldErrors } {
  const result = outreachFormSchema.safeParse(values)
  if (result.success) return { ok: true, values: result.data }
  const fieldErrors = z.flattenError(result.error).fieldErrors
  const errors: OutreachFieldErrors = {}
  for (const [key, messages] of Object.entries(fieldErrors)) {
    const first = messages?.[0]
    if (first) errors[key as keyof OutreachFormValues] = first
  }
  return { ok: false, errors }
}

/** Converts validated form values into repository input. `companyId` is resolved by the caller. */
export function outreachFormToInput(
  values: OutreachFormValues,
  companyId: string,
): CreateOutreachInput {
  const trimmed = (value: string): string | undefined => {
    const text = value.trim()
    return text ? text : undefined
  }
  return {
    companyId,
    contactId: trimmed(values.contactId),
    applicationId: trimmed(values.applicationId),
    type: values.type,
    sentAt: trimmed(values.sentAt),
    subject: trimmed(values.subject),
    messageNotes: trimmed(values.messageNotes),
    responseStatus: values.responseStatus,
    respondedAt: trimmed(values.respondedAt),
    followUpDate: trimmed(values.followUpDate),
  }
}
