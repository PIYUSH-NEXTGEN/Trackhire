import { useEffect, useId, useState, type FormEvent } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { Input, Select, Textarea } from '@/components/ui/Input'
import {
  APPLICATION_SOURCES,
  APPLICATION_STATUSES,
  EMPLOYMENT_TYPES,
  WORK_ARRANGEMENTS,
  type Application,
  type Company,
  type ResumeVersion,
} from '@/types/domain'
import {
  NEW_COMPANY,
  applicationToFormValues,
  emptyApplicationFormValues,
  formValuesToInput,
  validateApplicationForm,
  type ApplicationFieldErrors,
  type ApplicationFormValues,
} from '@/features/applications/applicationForm'
import { applicationRepository } from '@/db/repositories/applications'
import { companyRepository } from '@/db/repositories/companies'
import { RepositoryError } from '@/db/repositories/errors'

export interface ApplicationFormDialogProps {
  open: boolean
  onClose: () => void
  onSaved: (application: Application) => void
  /** When provided the form edits this application; otherwise it creates a new one. */
  application?: Application | null
  companies: Company[]
  resumeVersions: ResumeVersion[]
  onCompanyCreated?: (company: Company) => void
}

export function ApplicationFormDialog({
  open,
  onClose,
  onSaved,
  application,
  companies,
  resumeVersions,
  onCompanyCreated,
}: ApplicationFormDialogProps) {
  const formId = useId()
  const sourcesListId = useId()
  const [values, setValues] = useState<ApplicationFormValues>(emptyApplicationFormValues)
  const [errors, setErrors] = useState<ApplicationFieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setValues(application ? applicationToFormValues(application) : emptyApplicationFormValues())
    setErrors({})
    setSubmitError(null)
    setSaving(false)
  }, [open, application])

  function update<K extends keyof ApplicationFormValues>(key: K, value: ApplicationFormValues[K]) {
    setValues((previous) => ({ ...previous, [key]: value }))
    if (errors[key]) {
      setErrors((previous) => ({ ...previous, [key]: undefined }))
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setSubmitError(null)
    const result = validateApplicationForm(values, { requirePosition: Boolean(application) })
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    setSaving(true)

    let companyId = result.values.companyId
    try {
      if (companyId === NEW_COMPANY) {
        const company = await companyRepository.create({ name: result.values.newCompanyName.trim() })
        companyId = company.id
        onCompanyCreated?.(company)
      }
    } catch (error) {
      setSaving(false)
      if (error instanceof RepositoryError && error.code === 'DUPLICATE_COMPANY') {
        setErrors({ newCompanyName: error.message })
      } else {
        setSubmitError('Could not create the company. Your form was not saved. Try again.')
      }
      return
    }

    try {
      const input = formValuesToInput(result.values, companyId)
      const saved = application
        ? await applicationRepository.update(application.id, input)
        : await applicationRepository.create(input)
      onSaved(saved)
      onClose()
    } catch (error) {
      setSubmitError(
        error instanceof RepositoryError
          ? error.message
          : 'Could not save the application. Your form was not saved. Try again.',
      )
      setSaving(false)
    }
  }

  const sourceField = (
    <Field label="Source" htmlFor={`${formId}-source`} error={errors.source}>
      <Input
        id={`${formId}-source`}
        list={sourcesListId}
        value={values.source}
        onChange={(e) => update('source', e.target.value)}
        placeholder="Select or type"
      />
      <datalist id={sourcesListId}>
        {APPLICATION_SOURCES.map((source) => (
          <option key={source} value={source} />
        ))}
      </datalist>
    </Field>
  )

  return (
    <Dialog
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={application ? 'Edit application' : 'Add application'}
      description={
        application
          ? 'Update the application details.'
          : 'Only company, date, and status are required.'
      }
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form={formId} disabled={saving}>
            {saving ? 'Saving…' : application ? 'Save changes' : 'Add application'}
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
          <Field label="Company" htmlFor={`${formId}-company`} required error={errors.companyId}>
            <Select
              id={`${formId}-company`}
              value={values.companyId}
              onChange={(e) => update('companyId', e.target.value)}
              aria-invalid={Boolean(errors.companyId)}
            >
              <option value="">Select a company</option>
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
              <option value={NEW_COMPANY}>+ New company…</option>
            </Select>
          </Field>

          {values.companyId === NEW_COMPANY ? (
            <Field
              label="New company name"
              htmlFor={`${formId}-new-company`}
              required
              error={errors.newCompanyName}
            >
              <Input
                id={`${formId}-new-company`}
                value={values.newCompanyName}
                onChange={(e) => update('newCompanyName', e.target.value)}
                placeholder="e.g. Acme Corp"
                autoFocus
                aria-invalid={Boolean(errors.newCompanyName)}
              />
            </Field>
          ) : application ? (
            <Field label="Position" htmlFor={`${formId}-position`} required error={errors.position}>
              <Input
                id={`${formId}-position`}
                value={values.position}
                onChange={(e) => update('position', e.target.value)}
                placeholder="e.g. Backend Developer"
                aria-invalid={Boolean(errors.position)}
              />
            </Field>
          ) : null}
        </div>

        {application && values.companyId === NEW_COMPANY && (
          <Field label="Position" htmlFor={`${formId}-position`} required error={errors.position}>
            <Input
              id={`${formId}-position`}
              value={values.position}
              onChange={(e) => update('position', e.target.value)}
              placeholder="e.g. Backend Developer"
              aria-invalid={Boolean(errors.position)}
            />
          </Field>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Application date" htmlFor={`${formId}-date`} required error={errors.applicationDate}>
            <Input
              id={`${formId}-date`}
              type="date"
              value={values.applicationDate}
              onChange={(e) => update('applicationDate', e.target.value)}
              aria-invalid={Boolean(errors.applicationDate)}
            />
          </Field>
          <Field label="Status" htmlFor={`${formId}-status`} required>
            <Select
              id={`${formId}-status`}
              value={values.status}
              onChange={(e) => update('status', e.target.value as ApplicationFormValues['status'])}
            >
              {APPLICATION_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {application && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Job posting URL" htmlFor={`${formId}-url`} error={errors.jobUrl}>
                <Input
                  id={`${formId}-url`}
                  type="url"
                  inputMode="url"
                  value={values.jobUrl}
                  onChange={(e) => update('jobUrl', e.target.value)}
                  placeholder="https://…"
                  aria-invalid={Boolean(errors.jobUrl)}
                />
              </Field>
              <Field label="Location" htmlFor={`${formId}-location`} error={errors.location}>
                <Input
                  id={`${formId}-location`}
                  value={values.location}
                  onChange={(e) => update('location', e.target.value)}
                  placeholder="e.g. Berlin, Germany"
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field label="Work arrangement" htmlFor={`${formId}-arrangement`} error={errors.workArrangement}>
                <Select
                  id={`${formId}-arrangement`}
                  value={values.workArrangement}
                  onChange={(e) =>
                    update('workArrangement', e.target.value as ApplicationFormValues['workArrangement'])
                  }
                >
                  <option value="">Not specified</option>
                  {WORK_ARRANGEMENTS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Employment type" htmlFor={`${formId}-employment`} error={errors.employmentType}>
                <Select
                  id={`${formId}-employment`}
                  value={values.employmentType}
                  onChange={(e) =>
                    update('employmentType', e.target.value as ApplicationFormValues['employmentType'])
                  }
                >
                  <option value="">Not specified</option>
                  {EMPLOYMENT_TYPES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </Select>
              </Field>
              {sourceField}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field label="Salary / stipend" htmlFor={`${formId}-salary`} error={errors.salary}>
                <Input
                  id={`${formId}-salary`}
                  inputMode="decimal"
                  value={values.salary}
                  onChange={(e) => update('salary', e.target.value)}
                  placeholder="e.g. 60000"
                  aria-invalid={Boolean(errors.salary)}
                />
              </Field>
              <Field label="Currency" htmlFor={`${formId}-currency`} error={errors.currency}>
                <Input
                  id={`${formId}-currency`}
                  value={values.currency}
                  maxLength={3}
                  onChange={(e) => update('currency', e.target.value)}
                  placeholder="USD"
                  aria-invalid={Boolean(errors.currency)}
                />
              </Field>
              <Field label="Resume version" htmlFor={`${formId}-resume`}>
                <Select
                  id={`${formId}-resume`}
                  value={values.resumeVersionId}
                  onChange={(e) => update('resumeVersionId', e.target.value)}
                >
                  <option value="">None</option>
                  {resumeVersions.map((resume) => (
                    <option key={resume.id} value={resume.id}>
                      {resume.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </>
        )}

        {!application && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{sourceField}</div>
        )}

        <Field label="Notes" htmlFor={`${formId}-notes`} error={errors.notes}>
          <Textarea
            id={`${formId}-notes`}
            value={values.notes}
            onChange={(e) => update('notes', e.target.value)}
            placeholder="Anything useful to remember about this application"
            rows={3}
          />
        </Field>
      </form>
    </Dialog>
  )
}
