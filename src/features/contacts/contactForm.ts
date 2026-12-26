import { z } from 'zod'
import { httpUrlField, normalizeHttpUrl } from '@/lib/url'
import type { Contact } from '@/types/domain'
import type { CreateContactInput } from '@/db/repositories/contacts'

export interface ContactFormValues {
  name: string
  designation: string
  companyId: string
  email: string
  linkedinUrl: string
  phone: string
  notes: string
}

export type ContactFieldErrors = Partial<Record<keyof ContactFormValues, string>>

export function emptyContactFormValues(): ContactFormValues {
  return {
    name: '',
    designation: '',
    companyId: '',
    email: '',
    linkedinUrl: '',
    phone: '',
    notes: '',
  }
}

export function contactToFormValues(contact: Contact): ContactFormValues {
  return {
    name: contact.name,
    designation: contact.designation ?? '',
    companyId: contact.companyId ?? '',
    email: contact.email ?? '',
    linkedinUrl: contact.linkedinUrl ?? '',
    phone: contact.phone ?? '',
    notes: contact.notes ?? '',
  }
}

const emailField = z
  .string()
  .trim()
  .max(254, 'Email is too long.')
  .refine((value) => value === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), {
    message: 'Enter a valid email address, for example name@example.com.',
  })

export const contactFormSchema = z.object({
  name: z.string().trim().min(1, 'Full name is required.').max(150, 'Name is too long.'),
  designation: z.string().trim().max(120, 'Designation is too long.'),
  companyId: z.string(),
  email: emailField,
  linkedinUrl: httpUrlField,
  phone: z
    .string()
    .trim()
    .max(40, 'Phone number is too long.')
    .refine((value) => value === '' || /^[+\d][\d\s().-]*$/.test(value), {
      message: 'Enter a valid phone number.',
    }),
  notes: z.string().max(5000, 'Notes are too long.'),
})

export function validateContactForm(
  values: ContactFormValues,
): { ok: true; values: ContactFormValues } | { ok: false; errors: ContactFieldErrors } {
  const result = contactFormSchema.safeParse(values)
  if (result.success) return { ok: true, values: result.data }
  const fieldErrors = z.flattenError(result.error).fieldErrors
  const errors: ContactFieldErrors = {}
  for (const [key, messages] of Object.entries(fieldErrors)) {
    const first = messages?.[0]
    if (first) errors[key as keyof ContactFormValues] = first
  }
  return { ok: false, errors }
}

export function contactFormToInput(values: ContactFormValues): CreateContactInput {
  const trimmed = (value: string): string | undefined => {
    const text = value.trim()
    return text ? text : undefined
  }
  return {
    name: values.name.trim(),
    designation: trimmed(values.designation),
    companyId: trimmed(values.companyId),
    email: trimmed(values.email),
    linkedinUrl: normalizeHttpUrl(values.linkedinUrl),
    phone: trimmed(values.phone),
    notes: trimmed(values.notes),
  }
}
