import { useEffect, useId, useState, type FormEvent } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { Input, Select, Textarea } from '@/components/ui/Input'
import type { Company, Contact } from '@/types/domain'
import {
  contactFormToInput,
  contactToFormValues,
  emptyContactFormValues,
  validateContactForm,
  type ContactFieldErrors,
  type ContactFormValues,
} from '@/features/contacts/contactForm'
import { contactRepository } from '@/db/repositories/contacts'
import { RepositoryError } from '@/db/repositories/errors'

export interface ContactFormDialogProps {
  open: boolean
  onClose: () => void
  onSaved: (contact: Contact) => void
  contact?: Contact | null
  companies: Company[]
}

export function ContactFormDialog({
  open,
  onClose,
  onSaved,
  contact,
  companies,
}: ContactFormDialogProps) {
  const formId = useId()
  const [values, setValues] = useState<ContactFormValues>(emptyContactFormValues)
  const [errors, setErrors] = useState<ContactFieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setValues(contact ? contactToFormValues(contact) : emptyContactFormValues())
    setErrors({})
    setSubmitError(null)
    setSaving(false)
  }, [open, contact])

  function update<K extends keyof ContactFormValues>(key: K, value: ContactFormValues[K]) {
    setValues((previous) => ({ ...previous, [key]: value }))
    if (errors[key]) {
      setErrors((previous) => ({ ...previous, [key]: undefined }))
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setSubmitError(null)
    const result = validateContactForm(values)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    setSaving(true)

    try {
      const input = contactFormToInput(result.values)
      const saved = contact
        ? await contactRepository.update(contact.id, input)
        : await contactRepository.create(input)
      onSaved(saved)
      onClose()
    } catch (error) {
      setSubmitError(
        error instanceof RepositoryError
          ? error.message
          : 'Could not save the contact. Your form was not saved. Try again.',
      )
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={contact ? 'Edit contact' : 'Add contact'}
      description="Only the full name is required."
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form={formId} disabled={saving}>
            {saving ? 'Saving…' : contact ? 'Save changes' : 'Add contact'}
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
          <Field label="Full name" htmlFor={`${formId}-name`} required error={errors.name}>
            <Input
              id={`${formId}-name`}
              value={values.name}
              onChange={(e) => update('name', e.target.value)}
              placeholder="e.g. Jane Doe"
              aria-invalid={Boolean(errors.name)}
            />
          </Field>
          <Field label="Designation" htmlFor={`${formId}-designation`} error={errors.designation}>
            <Input
              id={`${formId}-designation`}
              value={values.designation}
              onChange={(e) => update('designation', e.target.value)}
              placeholder="e.g. Recruiter"
              aria-invalid={Boolean(errors.designation)}
            />
          </Field>
        </div>

        <Field
          label="Company"
          htmlFor={`${formId}-company`}
          hint={companies.length === 0 ? 'Create a company from the Companies tab first.' : undefined}
        >
          <Select
            id={`${formId}-company`}
            value={values.companyId}
            onChange={(e) => update('companyId', e.target.value)}
          >
            <option value="">No company</option>
            {companies.map((company) => (
              <option key={company.id} value={company.id}>
                {company.name}
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Email" htmlFor={`${formId}-email`} error={errors.email}>
            <Input
              id={`${formId}-email`}
              type="email"
              value={values.email}
              onChange={(e) => update('email', e.target.value)}
              placeholder="name@example.com"
              aria-invalid={Boolean(errors.email)}
            />
          </Field>
          <Field label="Phone" htmlFor={`${formId}-phone`} error={errors.phone}>
            <Input
              id={`${formId}-phone`}
              type="tel"
              value={values.phone}
              onChange={(e) => update('phone', e.target.value)}
              placeholder="Optional"
              aria-invalid={Boolean(errors.phone)}
            />
          </Field>
        </div>

        <Field label="LinkedIn profile" htmlFor={`${formId}-linkedin`} error={errors.linkedinUrl}>
          <Input
            id={`${formId}-linkedin`}
            value={values.linkedinUrl}
            onChange={(e) => update('linkedinUrl', e.target.value)}
            placeholder="https://linkedin.com/in/…"
            aria-invalid={Boolean(errors.linkedinUrl)}
          />
        </Field>

        <Field label="Notes" htmlFor={`${formId}-notes`} error={errors.notes}>
          <Textarea
            id={`${formId}-notes`}
            value={values.notes}
            onChange={(e) => update('notes', e.target.value)}
            rows={3}
            placeholder="Anything useful to remember about this person"
          />
        </Field>
      </form>
    </Dialog>
  )
}
