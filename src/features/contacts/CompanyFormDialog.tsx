import { useEffect, useId, useState, type FormEvent } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { Input, Textarea } from '@/components/ui/Input'
import type { Company } from '@/types/domain'
import {
  companyFormToInput,
  companyToFormValues,
  emptyCompanyFormValues,
  validateCompanyForm,
  type CompanyFieldErrors,
  type CompanyFormValues,
} from '@/features/contacts/companyForm'
import { companyRepository } from '@/db/repositories/companies'
import { RepositoryError } from '@/db/repositories/errors'

export interface CompanyFormDialogProps {
  open: boolean
  onClose: () => void
  onSaved: (company: Company) => void
  company?: Company | null
}

export function CompanyFormDialog({ open, onClose, onSaved, company }: CompanyFormDialogProps) {
  const formId = useId()
  const [values, setValues] = useState<CompanyFormValues>(emptyCompanyFormValues)
  const [errors, setErrors] = useState<CompanyFieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setValues(company ? companyToFormValues(company) : emptyCompanyFormValues())
    setErrors({})
    setSubmitError(null)
    setSaving(false)
  }, [open, company])

  function update<K extends keyof CompanyFormValues>(key: K, value: CompanyFormValues[K]) {
    setValues((previous) => ({ ...previous, [key]: value }))
    if (errors[key]) {
      setErrors((previous) => ({ ...previous, [key]: undefined }))
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setSubmitError(null)
    const result = validateCompanyForm(values)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    setSaving(true)

    try {
      const input = companyFormToInput(result.values)
      const saved = company
        ? await companyRepository.update(company.id, input)
        : await companyRepository.create(input)
      onSaved(saved)
      onClose()
    } catch (error) {
      if (error instanceof RepositoryError) {
        if (error.code === 'DUPLICATE_COMPANY') {
          setErrors({ name: error.message })
        } else {
          setSubmitError(error.message)
        }
      } else {
        setSubmitError('Could not save the company. Your form was not saved. Try again.')
      }
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={company ? 'Edit company' : 'Add company'}
      description="Only the company name is required."
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form={formId} disabled={saving}>
            {saving ? 'Saving…' : company ? 'Save changes' : 'Add company'}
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

        <Field label="Company name" htmlFor={`${formId}-name`} required error={errors.name}>
          <Input
            id={`${formId}-name`}
            value={values.name}
            onChange={(e) => update('name', e.target.value)}
            placeholder="e.g. Acme Corp"
            aria-invalid={Boolean(errors.name)}
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Website" htmlFor={`${formId}-website`} error={errors.website}>
            <Input
              id={`${formId}-website`}
              value={values.website}
              onChange={(e) => update('website', e.target.value)}
              placeholder="https://…"
              aria-invalid={Boolean(errors.website)}
            />
          </Field>
          <Field label="LinkedIn page" htmlFor={`${formId}-linkedin`} error={errors.linkedinUrl}>
            <Input
              id={`${formId}-linkedin`}
              value={values.linkedinUrl}
              onChange={(e) => update('linkedinUrl', e.target.value)}
              placeholder="https://linkedin.com/company/…"
              aria-invalid={Boolean(errors.linkedinUrl)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Industry" htmlFor={`${formId}-industry`} error={errors.industry}>
            <Input
              id={`${formId}-industry`}
              value={values.industry}
              onChange={(e) => update('industry', e.target.value)}
              placeholder="e.g. Software"
              aria-invalid={Boolean(errors.industry)}
            />
          </Field>
          <Field label="Location" htmlFor={`${formId}-location`} error={errors.location}>
            <Input
              id={`${formId}-location`}
              value={values.location}
              onChange={(e) => update('location', e.target.value)}
              placeholder="e.g. Berlin, Germany"
              aria-invalid={Boolean(errors.location)}
            />
          </Field>
        </div>

        <Field label="Notes" htmlFor={`${formId}-notes`} error={errors.notes}>
          <Textarea
            id={`${formId}-notes`}
            value={values.notes}
            onChange={(e) => update('notes', e.target.value)}
            rows={3}
            placeholder="Anything useful to remember about this company"
          />
        </Field>
      </form>
    </Dialog>
  )
}
