import { useEffect, useId, useMemo, useState, type FormEvent } from 'react'
import { Plus, X } from 'lucide-react'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { Input, Select, Textarea } from '@/components/ui/Input'
import {
  INTERVIEW_TYPES,
  type Application,
  type Company,
  type Interview,
} from '@/types/domain'
import {
  emptyInterviewFormValues,
  interviewFormToInput,
  interviewToFormValues,
  validateInterviewForm,
  type InterviewFieldErrors,
  type InterviewFormValues,
} from '@/features/interviews/interviewForm'
import { interviewRepository } from '@/db/repositories/interviews'
import { RepositoryError } from '@/db/repositories/errors'
import { newId } from '@/lib/id'

export interface InterviewFormDialogProps {
  open: boolean
  onClose: () => void
  onSaved: (interview: Interview) => void
  interview?: Interview | null
  applications: Application[]
  companies: Company[]
}

export function InterviewFormDialog({
  open,
  onClose,
  onSaved,
  interview,
  applications,
  companies,
}: InterviewFormDialogProps) {
  const formId = useId()
  const [values, setValues] = useState<InterviewFormValues>(emptyInterviewFormValues)
  const [errors, setErrors] = useState<InterviewFieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [newTask, setNewTask] = useState('')

  useEffect(() => {
    if (!open) return
    setValues(interview ? interviewToFormValues(interview) : emptyInterviewFormValues())
    setErrors({})
    setSubmitError(null)
    setSaving(false)
    setNewTask('')
  }, [open, interview])

  const companyMap = useMemo(
    () => new Map(companies.map((company) => [company.id, company.name])),
    [companies],
  )

  function update<K extends keyof InterviewFormValues>(key: K, value: InterviewFormValues[K]) {
    setValues((previous) => ({ ...previous, [key]: value }))
    if (errors[key]) setErrors((previous) => ({ ...previous, [key]: undefined }))
  }

  function addTask() {
    const label = newTask.trim()
    if (!label) return
    update('checklist', [...values.checklist, { id: newId(), label, done: false }])
    setNewTask('')
  }

  function toggleTask(id: string) {
    update(
      'checklist',
      values.checklist.map((item) => (item.id === id ? { ...item, done: !item.done } : item)),
    )
  }

  function removeTask(id: string) {
    update(
      'checklist',
      values.checklist.filter((item) => item.id !== id),
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setSubmitError(null)
    const result = validateInterviewForm(values)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    setSaving(true)

    try {
      const input = interviewFormToInput(result.values)
      const saved = interview
        ? await interviewRepository.update(interview.id, input)
        : await interviewRepository.create(input)
      onSaved(saved)
      onClose()
    } catch (error) {
      setSubmitError(
        error instanceof RepositoryError
          ? error.message
          : 'Could not save the interview. Your form was not saved. Try again.',
      )
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={interview ? 'Edit interview' : 'Add interview'}
      description="Track each interview round, preparation, and its outcome."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form={formId} disabled={saving}>
            {saving ? 'Saving…' : interview ? 'Save changes' : 'Add interview'}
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
          <Field
            label="Application"
            htmlFor={`${formId}-application`}
            required
            error={errors.applicationId}
            hint={applications.length === 0 ? 'Add an application first.' : undefined}
          >
            <Select
              id={`${formId}-application`}
              value={values.applicationId}
              onChange={(e) => update('applicationId', e.target.value)}
              aria-invalid={Boolean(errors.applicationId)}
            >
              <option value="">Select an application</option>
              {applications.map((application) => (
                <option key={application.id} value={application.id}>
                  {application.position} — {companyMap.get(application.companyId) ?? 'Unknown company'}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Round" htmlFor={`${formId}-round`} required error={errors.round}>
            <Input
              id={`${formId}-round`}
              value={values.round}
              onChange={(e) => update('round', e.target.value)}
              placeholder="e.g. Round 1"
              aria-invalid={Boolean(errors.round)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Interview type" htmlFor={`${formId}-type`} required>
            <Select
              id={`${formId}-type`}
              value={values.type}
              onChange={(e) => update('type', e.target.value as InterviewFormValues['type'])}
            >
              {INTERVIEW_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Scheduled date and time"
            htmlFor={`${formId}-scheduled`}
            required
            error={errors.scheduledAt}
          >
            <Input
              id={`${formId}-scheduled`}
              type="datetime-local"
              value={values.scheduledAt}
              onChange={(e) => update('scheduledAt', e.target.value)}
              aria-invalid={Boolean(errors.scheduledAt)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Interviewer" htmlFor={`${formId}-interviewer`} error={errors.interviewer}>
            <Input
              id={`${formId}-interviewer`}
              value={values.interviewer}
              onChange={(e) => update('interviewer', e.target.value)}
              placeholder="Name or panel"
              aria-invalid={Boolean(errors.interviewer)}
            />
          </Field>
          <Field label="Meeting URL" htmlFor={`${formId}-meeting`} error={errors.meetingUrl}>
            <Input
              id={`${formId}-meeting`}
              value={values.meetingUrl}
              onChange={(e) => update('meetingUrl', e.target.value)}
              placeholder="https://…"
              aria-invalid={Boolean(errors.meetingUrl)}
            />
          </Field>
        </div>

        <fieldset className="rounded-md border border-border p-3">
          <legend className="px-1 text-xs font-medium text-text-muted">Preparation checklist</legend>
          {errors.checklist && (
            <p role="alert" className="mb-2 text-xs text-danger">
              {errors.checklist}
            </p>
          )}
          {values.checklist.length === 0 ? (
            <p className="text-sm text-text-muted">No preparation tasks yet.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {values.checklist.map((item) => (
                <li key={item.id} className="flex items-center gap-2">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-sm text-text">
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() => toggleTask(item.id)}
                      className="h-4 w-4 accent-[var(--m-accent)]"
                    />
                    <span className={item.done ? 'truncate text-text-muted line-through' : 'truncate'}>
                      {item.label}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => removeTask(item.id)}
                    className="rounded p-1 text-text-subtle hover:bg-surface-hover hover:text-danger"
                    aria-label={`Remove preparation task: ${item.label}`}
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-2.5 flex items-center gap-2">
            <Input
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addTask()
                }
              }}
              placeholder="Add a custom preparation task"
              aria-label="New preparation task"
              maxLength={200}
            />
            <Button size="sm" onClick={addTask} disabled={!newTask.trim()}>
              <Plus size={14} aria-hidden="true" />
              Add
            </Button>
          </div>
        </fieldset>

        <Field
          label="Preparation notes"
          htmlFor={`${formId}-prep`}
          error={errors.preparationNotes}
        >
          <Textarea
            id={`${formId}-prep`}
            value={values.preparationNotes}
            onChange={(e) => update('preparationNotes', e.target.value)}
            rows={2}
            placeholder="Topics to revise, projects to mention"
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Outcome" htmlFor={`${formId}-outcome`} error={errors.outcome}>
            <Input
              id={`${formId}-outcome`}
              value={values.outcome}
              onChange={(e) => update('outcome', e.target.value)}
              placeholder="e.g. Passed, Waiting, Rejected"
              aria-invalid={Boolean(errors.outcome)}
            />
          </Field>
        </div>

        <Field label="Questions asked" htmlFor={`${formId}-questions`} error={errors.questionsAsked}>
          <Textarea
            id={`${formId}-questions`}
            value={values.questionsAsked}
            onChange={(e) => update('questionsAsked', e.target.value)}
            rows={2}
            placeholder="Questions from the interviewer"
          />
        </Field>

        <Field label="Feedback" htmlFor={`${formId}-feedback`} error={errors.feedback}>
          <Textarea
            id={`${formId}-feedback`}
            value={values.feedback}
            onChange={(e) => update('feedback', e.target.value)}
            rows={2}
            placeholder="How it went, what to improve"
          />
        </Field>
      </form>
    </Dialog>
  )
}
