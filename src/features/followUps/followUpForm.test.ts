import { describe, expect, it } from 'vitest'
import {
  emptyFollowUpFormValues,
  followUpFormToInput,
  validateFollowUpForm,
} from '@/features/followUps/followUpForm'

describe('follow-up form', () => {
  it('requires a title and a valid date', () => {
    const result = validateFollowUpForm({
      ...emptyFollowUpFormValues(),
      title: '   ',
      dueAt: '2026-02-30',
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.title).toBeDefined()
      expect(result.errors.dueAt).toBeDefined()
    }
  })

  it('drops empty optional links', () => {
    const input = followUpFormToInput({
      ...emptyFollowUpFormValues(),
      title: '  Ping recruiter ',
      dueAt: '2026-12-28',
      notes: '  ',
    })
    expect(input).toEqual({
      title: 'Ping recruiter',
      dueAt: '2026-12-28',
      applicationId: undefined,
      outreachId: undefined,
      notes: undefined,
    })
  })
})
