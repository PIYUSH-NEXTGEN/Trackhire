import { describe, expect, it } from 'vitest'
import {
  applicationToFormValues,
  emptyApplicationFormValues,
  formValuesToInput,
  NEW_COMPANY,
  normalizeHttpUrl,
  validateApplicationForm,
} from '@/features/applications/applicationForm'
import type { Application } from '@/types/domain'

describe('normalizeHttpUrl', () => {
  it('adds https to bare domains and keeps valid links', () => {
    expect(normalizeHttpUrl('example.com/jobs/1')).toBe('https://example.com/jobs/1')
    expect(normalizeHttpUrl('https://example.com/job?a=1')).toBe('https://example.com/job?a=1')
  })

  it('rejects non-http schemes and invalid values', () => {
    expect(normalizeHttpUrl('javascript:alert(1)')).toBeUndefined()
    expect(normalizeHttpUrl('mailto:someone@example.com')).toBeUndefined()
    expect(normalizeHttpUrl('not a url')).toBeUndefined()
    expect(normalizeHttpUrl('   ')).toBeUndefined()
  })
})

describe('validateApplicationForm', () => {
  it('accepts the minimal valid form', () => {
    const values = {
      ...emptyApplicationFormValues(),
      companyId: 'company-1',
      position: '  Backend Developer  ',
    }
    const result = validateApplicationForm(values)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.values.position).toBe('Backend Developer')
  })

  it('reports required position, company, and date errors', () => {
    const result = validateApplicationForm({
      ...emptyApplicationFormValues(),
      companyId: '',
      position: '   ',
      applicationDate: '2026-13-40',
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.companyId).toBeDefined()
      expect(result.errors.position).toBeDefined()
      expect(result.errors.applicationDate).toBeDefined()
    }
  })

  it('allows a blank position when adding an application', () => {
    const result = validateApplicationForm(
      {
        ...emptyApplicationFormValues(),
        companyId: 'company-1',
        position: '',
      },
      { requirePosition: false },
    )
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.values.position).toBe('')
  })

  it('requires a new company name when the new-company option is chosen', () => {
    const withEmpty = validateApplicationForm({
      ...emptyApplicationFormValues(),
      companyId: NEW_COMPANY,
      position: 'Developer',
      newCompanyName: '  ',
    })
    expect(withEmpty.ok).toBe(false)
    if (!withEmpty.ok) expect(withEmpty.errors.newCompanyName).toBeDefined()

    const withName = validateApplicationForm({
      ...emptyApplicationFormValues(),
      companyId: NEW_COMPANY,
      position: 'Developer',
      newCompanyName: 'Acme',
    })
    expect(withName.ok).toBe(true)
  })

  it('rejects bad links, salary, currency, and enums', () => {
    const result = validateApplicationForm({
      ...emptyApplicationFormValues(),
      companyId: 'company-1',
      position: 'Developer',
      jobUrl: 'javascript:alert(1)',
      salary: '12k',
      currency: 'US',
      workArrangement: 'Mars' as never,
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.jobUrl).toBeDefined()
      expect(result.errors.salary).toBeDefined()
      expect(result.errors.currency).toBeDefined()
      expect(result.errors.workArrangement).toBeDefined()
    }
  })
})

describe('form mapping', () => {
  it('converts blank optional fields to undefined and normalizes values', () => {
    const input = formValuesToInput(
      {
        ...emptyApplicationFormValues(),
        companyId: NEW_COMPANY,
        newCompanyName: 'Acme',
        position: 'Developer',
        jobUrl: 'example.com/job',
        salary: '60000',
        currency: 'usd',
        source: '  LinkedIn ',
        resumeVersionId: '',
        notes: '   ',
      },
      'company-9',
    )
    expect(input).toMatchObject({
      companyId: 'company-9',
      jobUrl: 'https://example.com/job',
      salary: 60000,
      currency: 'USD',
      source: 'LinkedIn',
    })
    expect(input.resumeVersionId).toBeUndefined()
    expect(input.notes).toBeUndefined()
    expect(input.workArrangement).toBeUndefined()
  })

  it('round-trips an application into edit form values', () => {
    const app: Application = {
      id: 'a1',
      companyId: 'c1',
      position: 'Developer',
      jobUrl: 'https://example.com/job',
      location: 'Remote',
      workArrangement: 'Remote',
      employmentType: 'Full-time',
      salary: 50000,
      currency: 'EUR',
      applicationDate: '2026-12-01',
      source: 'Referral',
      status: 'Interview Scheduled',
      resumeVersionId: 'r1',
      notes: 'Good fit',
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-02T10:00:00.000Z',
    }
    const values = applicationToFormValues(app)
    expect(values).toMatchObject({
      companyId: 'c1',
      position: 'Developer',
      salary: '50000',
      currency: 'EUR',
      status: 'Interview Scheduled',
      resumeVersionId: 'r1',
    })
    const input = formValuesToInput(values, app.companyId)
    expect(input).toEqual({
      companyId: 'c1',
      position: 'Developer',
      jobUrl: 'https://example.com/job',
      location: 'Remote',
      workArrangement: 'Remote',
      employmentType: 'Full-time',
      salary: 50000,
      currency: 'EUR',
      applicationDate: '2026-12-01',
      source: 'Referral',
      status: 'Interview Scheduled',
      resumeVersionId: 'r1',
      notes: 'Good fit',
    })
  })
})
