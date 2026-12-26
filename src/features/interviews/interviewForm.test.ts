import { describe, expect, it } from 'vitest'
import {
  defaultInterviewChecklist,
  emptyInterviewFormValues,
  interviewFormToInput,
  interviewToFormValues,
  isoToLocalDateTimeInput,
  localDateTimeInputToIso,
  validateInterviewForm,
} from '@/features/interviews/interviewForm'
import type { Interview } from '@/types/domain'
import { validateGoalForm, goalFormToInput, emptyGoalFormValues } from '@/features/goals/goalForm'

describe('interview form', () => {
  it('requires an application, round, and valid date/time', () => {
    const result = validateInterviewForm({
      ...emptyInterviewFormValues(),
      applicationId: '',
      round: ' ',
      scheduledAt: '',
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.applicationId).toBeDefined()
      expect(result.errors.round).toBeDefined()
      expect(result.errors.scheduledAt).toBeDefined()
    }
  })

  it('rejects a bad meeting link and empty checklist labels', () => {
    const result = validateInterviewForm({
      ...emptyInterviewFormValues(),
      applicationId: 'a1',
      scheduledAt: '2026-12-28T10:00',
      meetingUrl: 'javascript:alert(1)',
      checklist: [{ id: 'c1', label: '  ', done: false }],
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.meetingUrl).toBeDefined()
      expect(result.errors.checklist).toBeDefined()
    }
  })

  it('round-trips an interview and converts local datetime values', () => {
    const scheduledAt = new Date(2026, 11, 28, 14, 30).toISOString()
    const interview: Interview = {
      id: 'i1',
      applicationId: 'a1',
      round: 'Round 2',
      type: 'Managerial',
      scheduledAt,
      interviewer: 'Jane Doe',
      meetingUrl: 'https://meet.example.com/abc',
      outcome: 'Passed',
      checklist: [{ id: 'c1', label: 'Research company', done: true }],
      createdAt: scheduledAt,
      updatedAt: scheduledAt,
    }
    const values = interviewToFormValues(interview)
    expect(values.scheduledAt).toBe('2026-12-28T14:30')
    expect(localDateTimeInputToIso(values.scheduledAt)).toBe(scheduledAt)
    expect(isoToLocalDateTimeInput(scheduledAt)).toBe('2026-12-28T14:30')

    const validated = validateInterviewForm(values)
    expect(validated.ok).toBe(true)
    if (validated.ok) {
      const input = interviewFormToInput(validated.values)
      expect(input).toMatchObject({
        applicationId: 'a1',
        round: 'Round 2',
        type: 'Managerial',
        scheduledAt,
        interviewer: 'Jane Doe',
        meetingUrl: 'https://meet.example.com/abc',
        outcome: 'Passed',
      })
      expect(input.checklist).toEqual([{ id: 'c1', label: 'Research company', done: true }])
    }
  })

  it('creates the five default preparation tasks', () => {
    const checklist = defaultInterviewChecklist()
    expect(checklist).toHaveLength(5)
    expect(checklist.every((item) => item.done === false)).toBe(true)
  })
})

describe('goal form', () => {
  it('rejects invalid targets', () => {
    for (const target of ['0', '-2', '2.5', 'abc', '10001', '']) {
      const result = validateGoalForm({ ...emptyGoalFormValues(), target })
      expect(result.ok).toBe(false)
    }
  })

  it('converts a valid goal form to repository input', () => {
    const values = {
      ...emptyGoalFormValues(),
      activityType: 'linkedin_dm' as const,
      target: '10',
      period: 'weekly' as const,
      enabled: false,
    }
    const result = validateGoalForm(values)
    expect(result.ok).toBe(true)
    expect(goalFormToInput(values)).toEqual({
      activityType: 'linkedin_dm',
      target: 10,
      period: 'weekly',
      enabled: false,
    })
  })
})
