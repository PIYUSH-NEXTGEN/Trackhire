import { useEffect, useId, useMemo, useState, type FormEvent } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { Input, Select, Textarea } from '@/components/ui/Input'
import type { Application, Company, FollowUp, Outreach } from '@/types/domain'
import {
  emptyFollowUpFormValues,
  followUpFormToInput,
  followUpToFormValues,
  validateFollowUpForm,
  type FollowUpFieldErrors,
  type FollowUpFormValues,
} from '@/features/followUps/followUpForm'
import { followUpRepository } from '@/db/repositories/followUps'
import { RepositoryError } from '@/db/repositories/errors'

export interface FollowUpFormDialogProps {
  open: boolean
  onClose: () => void
  onSaved: (followUp: FollowUp) => void
  followUp?: FollowUp | null
  applications: Application[]
  outreach: Outreach[]
  companies: Company[]
  /** Pre-select these when scheduling from a specific record. */
  defaultApplicationId?: string
  defaultOutreachId?: string
}

export function FollowUpFormDialog({
  open,
  onClose,
  onSaved,
  followUp,
  applications,
  outreach,
  companies,
  defaultApplicationId,
  defaultOutreachId,
}: FollowUpFormDialogProps) {
  const formId = useId()
  const [values, setValues] = useState<FollowUpFormValues>(emptyFollowUpFormValues)
  const [errors, setErrors] = useState<FollowUpFieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    if (followUp) {
      setValues(followUpToFormValues(followUp))
    } else {
      setValues({
        ...emptyFollowUpFormValues(),
        applicationId: defaultApplicationId ?? '',
        outreachId: defaultOutreachId ?? '',
      })
    }
    setErrors({})
    setSubmitError(null)
    setSaving(false)
  }, [open, followUp, defaultApplicationId, defaultOutreachId])

  const companyMap = useMemo(
    () => new Map(companies.map((company) => [company.id, company.name])),
    [companies],
  )

  function update<K extends keyof FollowUpFormValues>(key: K, value: FollowUpFormValues[K]) {
    setValues((previous) => ({ ...previous, [key]: value }))
    if (errors[key]) setErrors((previous) => ({ ...previous, [key]: undefined }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setSubmitError(null)
    const result = validateFollowUpForm(values)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    setSaving(true)

    try {
      const input = followUpFormToInput(result.values)
      const saved = followUp
        ? await followUpRepository.update(followUp.id, input)
        : await followUpRepository.create({ ...input, status: 'pending' })
      onSaved(saved)
      onClose()
    } catch (error) {
      setSubmitError(
        error instanceof RepositoryError
          ? error.message
          : 'Could not save the follow-up. Your form was not saved. Try again.',
      )
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={followUp ? 'Edit follow-up' : 'Schedule follow-up'}
      description="TrackHire shows follow-ups on the Dashboard when you open the app."
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form={formId} disabled={saving}>
            {saving ? 'Saving…' : followUp ? 'Save changes' : 'Schedule follow-up'}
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Title" htmlFor={`${formId}-title`} required error={errors.title}>
            <Input
              id={`${formId}-title`}
              value={values.title}
              onChange={(e) => update('title', e.target.value)}
              placeholder="e.g. Follow up with recruiter"
              aria-invalid={Boolean(errors.title)}
            />
          </Field>
          <Field label="Due date" htmlFor={`${formId}-due`} required error={errors.dueAt}>
            <Input
              id={`${formId}-due`}
              type="date"
              value={values.dueAt}
              onChange={(e) => update('dueAt', e.target.value)}
              aria-invalid={Boolean(errors.dueAt)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Related application" htmlFor={`${formId}-application`}>
            <Select
              id={`${formId}-application`}
              value={values.applicationId}
              onChange={(e) => update('applicationId', e.target.value)}
            >
              <option value="">None</option>
              {applications.map((application) => (
                <option key={application.id} value={application.id}>
                  {application.position} — {companyMap.get(application.companyId) ?? 'Unknown company'}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Related outreach" htmlFor={`${formId}-outreach`}>
            <Select
              id={`${formId}-outreach`}
              value={values.outreachId}
              onChange={(e) => update('outreachId', e.target.value)}
            >
              <option value="">None</option>
              {outreach.map((record) => (
                <option key={record.id} value={record.id}>
                  {record.type} — {companyMap.get(record.companyId) ?? 'Unknown company'}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Notes" htmlFor={`${formId}-notes`} error={errors.notes}>
          <Textarea
            id={`${formId}-notes`}
            value={values.notes}
            onChange={(e) => update('notes', e.target.value)}
            rows={3}
            placeholder="What do you need to do?"
          />
        </Field>
      </form>
    </Dialog>
  )
}
