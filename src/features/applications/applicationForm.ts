import { z } from 'zod'
import {
  APPLICATION_STATUSES,
  EMPLOYMENT_TYPES,
  WORK_ARRANGEMENTS,
  type Application,
  type ApplicationStatus,
  type EmploymentType,
  type WorkArrangement,
} from '@/types/domain'
import { isDateOnly, todayLocalDate } from '@/lib/dates'
import { httpUrlField, normalizeHttpUrl } from '@/lib/url'
import type { CreateApplicationInput } from '@/db/repositories/applications'

export { normalizeHttpUrl } from '@/lib/url'

/** Sentinel select value: create a new company from the application form. */
export const NEW_COMPANY = '__new__'

export interface ApplicationFormValues {
  companyId: string
  newCompanyName: string
  position: string
  jobUrl: string
  location: string
  workArrangement: '' | WorkArrangement
  employmentType: '' | EmploymentType
  salary: string
  currency: string
  applicationDate: string
  source: string
  status: ApplicationStatus
  resumeVersionId: string
  notes: string
}

export function emptyApplicationFormValues(): ApplicationFormValues {
  return {
    companyId: '',
    newCompanyName: '',
    position: '',
    jobUrl: '',
    location: '',
    workArrangement: '',
    employmentType: '',
    salary: '',
    currency: '',
    applicationDate: todayLocalDate(),
    source: '',
    status: 'Applied',
    resumeVersionId: '',
    notes: '',
  }
}

export function applicationToFormValues(application: Application): ApplicationFormValues {
  return {
    companyId: application.companyId,
    newCompanyName: '',
    position: application.position,
    jobUrl: application.jobUrl ?? '',
    location: application.location ?? '',
    workArrangement: application.workArrangement ?? '',
    employmentType: application.employmentType ?? '',
    salary: application.salary !== undefined ? String(application.salary) : '',
    currency: application.currency ?? '',
    applicationDate: application.applicationDate,
    source: application.source ?? '',
    status: application.status,
    resumeVersionId: application.resumeVersionId ?? '',
    notes: application.notes ?? '',
  }
}

const salaryField = z
  .string()
  .trim()
  .refine((value) => value === '' || /^\d+(\.\d{1,2})?$/.test(value), {
    message: 'Enter the salary as a number, for example 60000.',
  })

function buildApplicationFormSchema(requirePosition: boolean) {
  return z
    .object({
      companyId: z.string().min(1, 'Select a company.'),
      newCompanyName: z.string().trim().max(120, 'Company name is too long.'),
      position: requirePosition
        ? z.string().trim().min(1, 'Position is required.').max(150, 'Position is too long.')
        : z.string().trim().max(150, 'Position is too long.'),
      jobUrl: httpUrlField,
      location: z.string().trim().max(150, 'Location is too long.'),
      workArrangement: z.union([z.enum(WORK_ARRANGEMENTS), z.literal('')]),
      employmentType: z.union([z.enum(EMPLOYMENT_TYPES), z.literal('')]),
      salary: salaryField,
      currency: z
        .string()
        .trim()
        .max(3, 'Use a 3-letter currency code, for example USD.')
        .refine((value) => value === '' || /^[A-Za-z]{3}$/.test(value), {
          message: 'Use a 3-letter currency code, for example USD.',
        }),
      applicationDate: z
        .string()
        .trim()
        .refine((value) => isDateOnly(value), { message: 'Enter a valid application date.' }),
      source: z.string().trim().max(100, 'Source is too long.'),
      status: z.enum(APPLICATION_STATUSES),
      resumeVersionId: z.string(),
      notes: z.string().max(5000, 'Notes are too long.'),
    })
    .superRefine((values, ctx) => {
      if (values.companyId === NEW_COMPANY && !values.newCompanyName.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['newCompanyName'],
          message: 'Enter the company name.',
        })
      }
    })
}

export const applicationFormSchema = buildApplicationFormSchema(true)
const newApplicationFormSchema = buildApplicationFormSchema(false)

export type ApplicationFieldErrors = Partial<Record<keyof ApplicationFormValues, string>>

export function validateApplicationForm(
  values: ApplicationFormValues,
  options: { requirePosition?: boolean } = {},
): { ok: true; values: ApplicationFormValues } | { ok: false; errors: ApplicationFieldErrors } {
  const schema = options.requirePosition === false ? newApplicationFormSchema : applicationFormSchema
  const result = schema.safeParse(values)
  if (result.success) return { ok: true, values: result.data }
  const fieldErrors = z.flattenError(result.error).fieldErrors
  const errors: ApplicationFieldErrors = {}
  for (const [key, messages] of Object.entries(fieldErrors)) {
    const first = messages?.[0]
    if (first) errors[key as keyof ApplicationFormValues] = first
  }
  return { ok: false, errors }
}

/**
 * Converts validated form values into repository input. `companyId` is passed in
 * because a new company may have been created during submit.
 */
export function formValuesToInput(
  values: ApplicationFormValues,
  companyId: string,
): CreateApplicationInput {
  const trimmed = (value: string): string | undefined => {
    const text = value.trim()
    return text ? text : undefined
  }
  return {
    companyId,
    position: values.position.trim(),
    jobUrl: normalizeHttpUrl(values.jobUrl),
    location: trimmed(values.location),
    workArrangement: values.workArrangement || undefined,
    employmentType: values.employmentType || undefined,
    salary: values.salary.trim() ? Number(values.salary.trim()) : undefined,
    currency: values.currency.trim() ? values.currency.trim().toUpperCase() : undefined,
    applicationDate: values.applicationDate.trim(),
    source: trimmed(values.source),
    status: values.status,
    resumeVersionId: trimmed(values.resumeVersionId),
    notes: trimmed(values.notes),
  }
}
