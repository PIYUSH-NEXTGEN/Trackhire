import { useEffect, useId, useState, type FormEvent } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { Input, Select } from '@/components/ui/Input'
import type { Goal, GoalPeriod } from '@/types/domain'
import {
  emptyGoalFormValues,
  goalFormToInput,
  goalToFormValues,
  validateGoalForm,
  type GoalFieldErrors,
  type GoalFormValues,
} from '@/features/goals/goalForm'
import { GOAL_ACTIVITY_OPTIONS } from '@/services/analytics/goalProgress'
import { goalRepository } from '@/db/repositories/goals'
import { RepositoryError } from '@/db/repositories/errors'

export interface GoalFormDialogProps {
  open: boolean
  onClose: () => void
  onSaved: (goal: Goal) => void
  goal?: Goal | null
  existingGoals: Goal[]
}

export function GoalFormDialog({
  open,
  onClose,
  onSaved,
  goal,
  existingGoals,
}: GoalFormDialogProps) {
  const formId = useId()
  const [values, setValues] = useState<GoalFormValues>(emptyGoalFormValues)
  const [errors, setErrors] = useState<GoalFieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setValues(goal ? goalToFormValues(goal) : emptyGoalFormValues())
    setErrors({})
    setSubmitError(null)
    setSaving(false)
  }, [open, goal])

  function update<K extends keyof GoalFormValues>(key: K, value: GoalFormValues[K]) {
    setValues((previous) => ({ ...previous, [key]: value }))
    if (errors[key]) setErrors((previous) => ({ ...previous, [key]: undefined }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setSubmitError(null)
    const result = validateGoalForm(values)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    const duplicate = existingGoals.find(
      (existing) =>
        existing.id !== goal?.id &&
        existing.activityType === result.values.activityType &&
        existing.period === result.values.period,
    )
    if (duplicate) {
      setErrors({
        activityType: 'A goal for this activity and period already exists. Edit that goal instead.',
      })
      return
    }
    setErrors({})
    setSaving(true)

    try {
      const input = goalFormToInput(result.values)
      const saved = goal
        ? await goalRepository.update(goal.id, input)
        : await goalRepository.create(input)
      onSaved(saved)
      onClose()
    } catch (error) {
      setSubmitError(
        error instanceof RepositoryError
          ? error.message
          : 'Could not save the goal. Your form was not saved. Try again.',
      )
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={goal ? 'Edit goal' : 'Add goal'}
      description="Set a daily or weekly target. Progress is calculated from your records."
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form={formId} disabled={saving}>
            {saving ? 'Saving…' : goal ? 'Save changes' : 'Add goal'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        {submitError && (
          <p
            role="alert"
            className="rounded-md border border-danger/40 bg-danger-soft px-3 py-2 text-xs text-danger"
          >
            {submitError}
          </p>
        )}

        <Field label="Activity" htmlFor={`${formId}-activity`} error={errors.activityType}>
          <Select
            id={`${formId}-activity`}
            value={values.activityType}
            onChange={(e) => update('activityType', e.target.value as GoalFormValues['activityType'])}
            aria-invalid={Boolean(errors.activityType)}
          >
            {GOAL_ACTIVITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Target" htmlFor={`${formId}-target`} required error={errors.target}>
            <Input
              id={`${formId}-target`}
              type="number"
              min={1}
              max={10000}
              step={1}
              inputMode="numeric"
              value={values.target}
              onChange={(e) => update('target', e.target.value)}
              aria-invalid={Boolean(errors.target)}
            />
          </Field>
          <Field label="Period" htmlFor={`${formId}-period`}>
            <Select
              id={`${formId}-period`}
              value={values.period}
              onChange={(e) => update('period', e.target.value as GoalPeriod)}
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
            </Select>
          </Field>
        </div>

        <label className="flex items-center gap-2 text-sm text-text">
          <input
            type="checkbox"
            checked={values.enabled}
            onChange={(e) => update('enabled', e.target.checked)}
            className="h-4 w-4 accent-[var(--m-accent)]"
          />
          Goal is active
        </label>
      </form>
    </Dialog>
  )
}
