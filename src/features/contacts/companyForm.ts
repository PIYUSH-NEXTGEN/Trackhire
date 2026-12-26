import { z } from 'zod'
import { httpUrlField, normalizeHttpUrl } from '@/lib/url'
import type { Company } from '@/types/domain'
import type { CreateCompanyInput } from '@/db/repositories/companies'

export interface CompanyFormValues {
  name: string
  website: string
  linkedinUrl: string
  industry: string
  location: string
  notes: string
}

export type CompanyFieldErrors = Partial<Record<keyof CompanyFormValues, string>>

export function emptyCompanyFormValues(): CompanyFormValues {
  return { name: '', website: '', linkedinUrl: '', industry: '', location: '', notes: '' }
}

export function companyToFormValues(company: Company): CompanyFormValues {
  return {
    name: company.name,
    website: company.website ?? '',
    linkedinUrl: company.linkedinUrl ?? '',
    industry: company.industry ?? '',
    location: company.location ?? '',
    notes: company.notes ?? '',
  }
}

export const companyFormSchema = z.object({
  name: z.string().trim().min(1, 'Company name is required.').max(120, 'Company name is too long.'),
  website: httpUrlField,
  linkedinUrl: httpUrlField,
  industry: z.string().trim().max(100, 'Industry is too long.'),
  location: z.string().trim().max(150, 'Location is too long.'),
  notes: z.string().max(5000, 'Notes are too long.'),
})

export function validateCompanyForm(
  values: CompanyFormValues,
): { ok: true; values: CompanyFormValues } | { ok: false; errors: CompanyFieldErrors } {
  const result = companyFormSchema.safeParse(values)
  if (result.success) return { ok: true, values: result.data }
  const fieldErrors = z.flattenError(result.error).fieldErrors
  const errors: CompanyFieldErrors = {}
  for (const [key, messages] of Object.entries(fieldErrors)) {
    const first = messages?.[0]
    if (first) errors[key as keyof CompanyFormValues] = first
  }
  return { ok: false, errors }
}

export function companyFormToInput(values: CompanyFormValues): CreateCompanyInput {
  const trimmed = (value: string): string | undefined => {
    const text = value.trim()
    return text ? text : undefined
  }
  return {
    name: values.name.trim(),
    website: normalizeHttpUrl(values.website),
    linkedinUrl: normalizeHttpUrl(values.linkedinUrl),
    industry: trimmed(values.industry),
    location: trimmed(values.location),
    notes: trimmed(values.notes),
  }
}
