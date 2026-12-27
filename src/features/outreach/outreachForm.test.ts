import { describe, expect, it } from 'vitest'
import {
  emptyOutreachFormValues,
  outreachFormToInput,
  outreachToFormValues,
  validateOutreachForm,
} from '@/features/outreach/outreachForm'
import { NEW_COMPANY } from '@/features/applications/applicationForm'
import { todayLocalDate } from '@/lib/dates'
import type { Outreach } from '@/types/domain'

describe('outreach form validation', () => {
  it('requires a company and a sent date for sent records', () => {
    const result = validateOutreachForm({
      ...emptyOutreachFormValues(),
      companyId: '',
      sentAt: '',
      responseStatus: 'Sent',
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.companyId).toBeDefined()
      expect(result.errors.sentAt).toBeDefined()
    }
  })

  it('allows an empty sent date when the status is Not Sent', () => {
    const result = validateOutreachForm({
      ...emptyOutreachFormValues(),
      companyId: 'c1',
      sentAt: '',
      responseStatus: 'Not Sent',
    })
    expect(result.ok).toBe(true)
  })

  it('rejects invalid dates and a missing new company name', () => {
    const result = validateOutreachForm({
      ...emptyOutreachFormValues(),
      companyId: NEW_COMPANY,
      newCompanyName: ' ',
      sentAt: '2026-02-30',
      followUpDate: 'soon',
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.newCompanyName).toBeDefined()
      expect(result.errors.sentAt).toBeDefined()
      expect(result.errors.followUpDate).toBeDefined()
    }
  })
})

describe('outreach form mapping', () => {
  it('drops empty optional fields', () => {
    const input = outreachFormToInput(
      {
        ...emptyOutreachFormValues(),
        companyId: NEW_COMPANY,
        newCompanyName: 'Acme',
        subject: '  ',
        contactId: '',
        applicationId: '',
        followUpDate: '2026-12-30',
      },
      'company-1',
    )
    expect(input).toEqual({
      companyId: 'company-1',
      contactId: undefined,
      applicationId: undefined,
      type: 'Cold Email',
      sentAt: todayLocalDate(),
      subject: undefined,
      messageNotes: undefined,
      responseStatus: 'Sent',
      respondedAt: undefined,
      followUpDate: '2026-12-30',
    })
  })

  it('round-trips an outreach record into form values', () => {
    const record: Outreach = {
      id: 'o1',
      companyId: 'c1',
      contactId: 'p1',
      applicationId: 'a1',
      type: 'LinkedIn DM',
      sentAt: '2026-12-01',
      subject: 'Hello',
      messageNotes: 'Short note',
      responseStatus: 'Replied',
      respondedAt: '2026-12-03',
      followUpDate: '2026-12-10',
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-03T10:00:00.000Z',
    }
    const values = outreachToFormValues(record)
    expect(values.newCompanyName).toBe('')
    expect(outreachFormToInput(values, record.companyId)).toEqual({
      companyId: 'c1',
      contactId: 'p1',
      applicationId: 'a1',
      type: 'LinkedIn DM',
      sentAt: '2026-12-01',
      subject: 'Hello',
      messageNotes: 'Short note',
      responseStatus: 'Replied',
      respondedAt: '2026-12-03',
      followUpDate: '2026-12-10',
    })
  })
})
