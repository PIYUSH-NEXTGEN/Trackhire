import { useEffect, useId, useMemo, useState, type FormEvent } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { Input, Select, Textarea } from '@/components/ui/Input'
import {
  OUTREACH_TYPES,
  RESPONSE_STATUSES,
  type Application,
  type Company,
  type Contact,
  type Outreach,
} from '@/types/domain'
import { NEW_COMPANY } from '@/features/applications/applicationForm'
import {
  emptyOutreachFormValues,
  outreachFormToInput,
  outreachToFormValues,
  validateOutreachForm,
  type OutreachFieldErrors,
  type OutreachFormValues,
} from '@/features/outreach/outreachForm'
import { outreachRepository } from '@/db/repositories/outreach'
import { companyRepository } from '@/db/repositories/companies'
import { RepositoryError } from '@/db/repositories/errors'

export interface OutreachFormDialogProps {
  open: boolean
  onClose: () => void
  onSaved: (outreach: Outreach) => void
  outreach?: Outreach | null
  companies: Company[]
  contacts: Contact[]
  applications: Application[]
  onCompanyCreated?: (company: Company) => void
}

export function OutreachFormDialog({
  open,
  onClose,
  onSaved,
  outreach,
  companies,
  contacts,
  applications,
  onCompanyCreated,
}: OutreachFormDialogProps) {
  const formId = useId()
  const [values, setValues] = useState<OutreachFormValues>(emptyOutreachFormValues)
  const [errors, setErrors] = useState<OutreachFieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setValues(outreach ? outreachToFormValues(outreach) : emptyOutreachFormValues())
    setErrors({})
    setSubmitError(null)
    setSaving(false)
  }, [open, outreach])

  const contactLabel = useMemo(() => {
    const companyMap = new Map(companies.map((company) => [company.id, company.name]))
    return (contact: Contact) => {
      const company = contact.companyId ? companyMap.get(contact.companyId) : undefined
      return company ? `${contact.name} (${company})` : contact.name
    }
  }, [companies])

  const applicationOptions = useMemo(() => {
    const showAll = !values.companyId || values.companyId === NEW_COMPANY
    const list = showAll
      ? applications
      : applications.filter((application) => application.companyId === values.companyId)
    // Keep the current selection visible even if it belongs to another company.
    if (values.applicationId && !list.some((a) => a.id === values.applicationId)) {
      const current = applications.find((a) => a.id === values.applicationId)
      if (current) return [...list, current]
    }
    return list
  }, [applications, values.companyId, values.applicationId])

  function update<K extends keyof OutreachFormValues>(key: K, value: OutreachFormValues[K]) {
    setValues((previous) => {
      const next = { ...previous, [key]: value }
      if (key === 'companyId') {
        // Clear links that no longer belong to the selected company.
        const selectedContact = contacts.find((c) => c.id === next.contactId)
        if (selectedContact?.companyId && selectedContact.companyId !== value) {
          next.contactId = ''
        }
        const selectedApplication = applications.find((a) => a.id === next.applicationId)
        if (selectedApplication && selectedApplication.companyId !== value) {
          next.applicationId = ''
        }
      }
      return next
    })
    if (errors[key]) {
      setErrors((previous) => ({ ...previous, [key]: undefined }))
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setSubmitError(null)
    const result = validateOutreachForm(values)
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
      const input = outreachFormToInput(result.values, companyId)
      const saved = outreach
        ? await outreachRepository.update(outreach.id, input)
        : await outreachRepository.create(input)
      onSaved(saved)
      onClose()
    } catch (error) {
      setSubmitError(
        error instanceof RepositoryError
          ? error.message
          : 'Could not save the outreach record. Your form was not saved. Try again.',
      )
      setSaving(false)
    }
  }

  const status = values.responseStatus
  const showReplyDate = status === 'Replied' || values.respondedAt !== ''

  return (
    <Dialog
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={outreach ? 'Edit outreach' : 'Add outreach'}
      description="Record a cold email, DM, referral request, or recruiter message."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form={formId} disabled={saving}>
            {saving ? 'Saving…' : outreach ? 'Save changes' : 'Add outreach'}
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
          ) : (
            <Field label="Outreach type" htmlFor={`${formId}-type`} required>
              <Select
                id={`${formId}-type`}
                value={values.type}
                onChange={(e) => update('type', e.target.value as OutreachFormValues['type'])}
              >
                {OUTREACH_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </div>

        {values.companyId === NEW_COMPANY && (
          <Field label="Outreach type" htmlFor={`${formId}-type`} required>
            <Select
              id={`${formId}-type`}
              value={values.type}
              onChange={(e) => update('type', e.target.value as OutreachFormValues['type'])}
            >
              {OUTREACH_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </Select>
          </Field>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Contact person"
            htmlFor={`${formId}-contact`}
            hint={contacts.length === 0 ? 'Add contacts from the Contacts tab on the Dashboard.' : undefined}
          >
            <Select
              id={`${formId}-contact`}
              value={values.contactId}
              onChange={(e) => update('contactId', e.target.value)}
            >
              <option value="">None</option>
              {contacts.map((contact) => (
                <option key={contact.id} value={contact.id}>
                  {contactLabel(contact)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Associated application" htmlFor={`${formId}-application`}>
            <Select
              id={`${formId}-application`}
              value={values.applicationId}
              onChange={(e) => update('applicationId', e.target.value)}
            >
              <option value="">None</option>
              {applicationOptions.map((application) => (
                <option key={application.id} value={application.id}>
                  {application.position}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Date sent"
            htmlFor={`${formId}-sent`}
            required={status !== 'Not Sent'}
            error={errors.sentAt}
          >
            <Input
              id={`${formId}-sent`}
              type="date"
              value={values.sentAt}
              onChange={(e) => update('sentAt', e.target.value)}
              aria-invalid={Boolean(errors.sentAt)}
            />
          </Field>
          <Field label="Response status" htmlFor={`${formId}-response`} required>
            <Select
              id={`${formId}-response`}
              value={values.responseStatus}
              onChange={(e) =>
                update('responseStatus', e.target.value as OutreachFormValues['responseStatus'])
              }
            >
              {RESPONSE_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Follow-up date" htmlFor={`${formId}-followup`} error={errors.followUpDate}>
            <Input
              id={`${formId}-followup`}
              type="date"
              value={values.followUpDate}
              onChange={(e) => update('followUpDate', e.target.value)}
              aria-invalid={Boolean(errors.followUpDate)}
            />
          </Field>
          {showReplyDate && (
            <Field label="Reply date" htmlFor={`${formId}-replied`} error={errors.respondedAt}>
              <Input
                id={`${formId}-replied`}
                type="date"
                value={values.respondedAt}
                onChange={(e) => update('respondedAt', e.target.value)}
                aria-invalid={Boolean(errors.respondedAt)}
              />
            </Field>
          )}
        </div>

        <Field label="Subject" htmlFor={`${formId}-subject`} error={errors.subject}>
          <Input
            id={`${formId}-subject`}
            value={values.subject}
            onChange={(e) => update('subject', e.target.value)}
            placeholder="Email subject, if any"
            aria-invalid={Boolean(errors.subject)}
          />
        </Field>

        <Field label="Message notes" htmlFor={`${formId}-notes`} error={errors.messageNotes}>
          <Textarea
            id={`${formId}-notes`}
            value={values.messageNotes}
            onChange={(e) => update('messageNotes', e.target.value)}
            placeholder="What you sent or want to remember"
            rows={3}
          />
        </Field>
      </form>
    </Dialog>
  )
}
