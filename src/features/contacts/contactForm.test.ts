import { describe, expect, it } from 'vitest'
import {
  companyFormToInput,
  emptyCompanyFormValues,
  validateCompanyForm,
} from '@/features/contacts/companyForm'
import {
  contactFormToInput,
  emptyContactFormValues,
  validateContactForm,
} from '@/features/contacts/contactForm'

describe('company form', () => {
  it('requires a name and validates links', () => {
    const missing = validateCompanyForm(emptyCompanyFormValues())
    expect(missing.ok).toBe(false)
    if (!missing.ok) expect(missing.errors.name).toBeDefined()

    const badLink = validateCompanyForm({
      ...emptyCompanyFormValues(),
      name: 'Acme',
      website: 'javascript:alert(1)',
    })
    expect(badLink.ok).toBe(false)
    if (!badLink.ok) expect(badLink.errors.website).toBeDefined()
  })

  it('normalizes links and drops empty optional fields', () => {
    const input = companyFormToInput({
      ...emptyCompanyFormValues(),
      name: '  Acme ',
      website: 'acme.com',
      notes: '  ',
    })
    expect(input).toEqual({
      name: 'Acme',
      website: 'https://acme.com/',
      linkedinUrl: undefined,
      industry: undefined,
      location: undefined,
      notes: undefined,
    })
  })
})

describe('contact form', () => {
  it('requires a name and validates email and phone', () => {
    const result = validateContactForm({
      ...emptyContactFormValues(),
      name: ' ',
      email: 'not-an-email',
      phone: 'abc',
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.name).toBeDefined()
      expect(result.errors.email).toBeDefined()
      expect(result.errors.phone).toBeDefined()
    }
  })

  it('accepts a valid contact and converts blank optional fields', () => {
    const values = {
      ...emptyContactFormValues(),
      name: 'Jane Doe',
      email: 'jane@example.com',
      linkedinUrl: 'linkedin.com/in/janedoe',
    }
    const validated = validateContactForm(values)
    expect(validated.ok).toBe(true)
    const input = contactFormToInput(values)
    expect(input).toEqual({
      name: 'Jane Doe',
      designation: undefined,
      companyId: undefined,
      email: 'jane@example.com',
      linkedinUrl: 'https://linkedin.com/in/janedoe',
      phone: undefined,
      notes: undefined,
    })
  })
})
