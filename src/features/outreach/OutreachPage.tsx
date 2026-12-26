import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Pencil, Plus, Search, Send, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Badge } from '@/components/ui/Badge'
import {
  OUTREACH_TYPES,
  RESPONSE_STATUSES,
  type Application,
  type Company,
  type Contact,
  type Outreach,
  type ResponseStatus,
} from '@/types/domain'
import { outreachRepository } from '@/db/repositories/outreach'
import { companyRepository } from '@/db/repositories/companies'
import { contactRepository } from '@/db/repositories/contacts'
import { applicationRepository } from '@/db/repositories/applications'
import { todayLocalDate } from '@/lib/dates'
import { formatDateOnly } from '@/lib/format'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { summarizeOutreach, formatRate } from '@/services/analytics/outreachMetrics'
import { OutreachFormDialog } from '@/features/outreach/OutreachFormDialog'
import { RESPONSE_STATUS_TONES } from '@/features/applications/statusMeta'

function SummaryTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-3">
      <p className="text-xs text-text-muted">{label}</p>
      <p className="mt-1 text-xl font-semibold tracking-tight text-text">{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-text-subtle">{hint}</p>}
    </div>
  )
}

export function OutreachPage() {
  const [outreach, setOutreach] = useState<Outreach[]>([])
  const [companies, setCompanies] = useState<Company[]>([])
  const [contacts, setContacts] = useState<Contact[]>([])
  const [applications, setApplications] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search)
  const [companyFilter, setCompanyFilter] = useState('')
  const [contactFilter, setContactFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState<'' | Outreach['type']>('')
  const [statusFilter, setStatusFilter] = useState<'' | ResponseStatus>('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Outreach | null>(null)
  const [deleting, setDeleting] = useState<Outreach | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      const [outreachList, companyList, contactList, applicationList] = await Promise.all([
        outreachRepository.list(),
        companyRepository.list(),
        contactRepository.list(),
        applicationRepository.list(),
      ])
      setOutreach(outreachList)
      setCompanies(companyList)
      setContacts(contactList)
      setApplications(applicationList)
      setLoadError(null)
    } catch {
      setLoadError('Could not load outreach records from browser storage. Try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  const [searchParams, setSearchParams] = useSearchParams()
  useEffect(() => {
    if (loading || searchParams.get('new') !== '1') return
    openCreate()
    const next = new URLSearchParams(searchParams)
    next.delete('new')
    setSearchParams(next, { replace: true })
  }, [loading, searchParams, setSearchParams])

  const companyName = useCallback(
    (companyId: string) =>
      companies.find((company) => company.id === companyId)?.name ?? 'Unknown company',
    [companies],
  )
  const contactName = useCallback(
    (contactId: string | undefined) =>
      contactId ? (contacts.find((contact) => contact.id === contactId)?.name ?? null) : null,
    [contacts],
  )

  const summary = useMemo(() => summarizeOutreach(outreach, todayLocalDate()), [outreach])

  const filtered = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase()
    return outreach.filter((record) => {
      if (companyFilter && record.companyId !== companyFilter) return false
      if (contactFilter && record.contactId !== contactFilter) return false
      if (typeFilter && record.type !== typeFilter) return false
      if (statusFilter && record.responseStatus !== statusFilter) return false
      if (fromDate && (!record.sentAt || record.sentAt < fromDate)) return false
      if (toDate && (!record.sentAt || record.sentAt > toDate)) return false
      if (!query) return true
      const haystack = [
        companyName(record.companyId),
        contactName(record.contactId) ?? '',
        record.type,
        record.subject ?? '',
        record.messageNotes ?? '',
        record.responseStatus,
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(query)
    })
  }, [
    outreach,
    debouncedSearch,
    companyFilter,
    contactFilter,
    typeFilter,
    statusFilter,
    fromDate,
    toDate,
    companyName,
    contactName,
  ])

  const hasFilters = Boolean(
    debouncedSearch.trim() || companyFilter || contactFilter || typeFilter || statusFilter || fromDate || toDate,
  )

  function clearFilters() {
    setSearch('')
    setCompanyFilter('')
    setContactFilter('')
    setTypeFilter('')
    setStatusFilter('')
    setFromDate('')
    setToDate('')
  }

  function openCreate() {
    setEditing(null)
    setFormOpen(true)
  }

  function openEdit(record: Outreach) {
    setEditing(record)
    setFormOpen(true)
  }

  async function handleStatusChange(record: Outreach, responseStatus: ResponseStatus) {
    if (responseStatus === record.responseStatus) return
    setActionError(null)
    setStatusBusyId(record.id)
    try {
      await outreachRepository.update(record.id, { responseStatus })
      await reload()
    } catch {
      setActionError('Could not update the response status. The previous status is still shown. Try again.')
    } finally {
      setStatusBusyId(null)
    }
  }

  async function handleDeleteConfirm() {
    if (!deleting || deleteBusy) return
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      await outreachRepository.remove(deleting.id)
      setDeleting(null)
      await reload()
    } catch {
      setDeleteError('Could not delete the outreach record. It is still in your workspace. Try again.')
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Outreach"
        description="Record cold emails, LinkedIn DMs, referral requests, and replies."
        actions={
          <Button variant="primary" onClick={openCreate}>
            <Plus size={16} aria-hidden="true" />
            Add outreach
          </Button>
        }
      />

      {actionError && (
        <p
          role="alert"
          className="rounded-md border border-danger/40 bg-danger-soft px-3 py-2 text-xs text-danger"
        >
          {actionError}
        </p>
      )}

      {loadError ? (
        <EmptyState
          title="Could not load outreach"
          description={loadError}
          action={
            <Button
              variant="primary"
              onClick={() => {
                setLoading(true)
                void reload()
              }}
            >
              Try again
            </Button>
          }
        />
      ) : loading ? (
        <p role="status" className="py-10 text-center text-sm text-text-muted">
          Loading outreach…
        </p>
      ) : outreach.length === 0 ? (
        <EmptyState
          icon={<Send size={28} aria-hidden="true" />}
          title="No outreach recorded yet"
          description="Record your first cold email or LinkedIn DM. Mirai uses these records for response rates and follow-up reminders."
          action={
            <Button variant="primary" onClick={openCreate}>
              <Plus size={16} aria-hidden="true" />
              Add outreach
            </Button>
          }
        />
      ) : (
        <>
          <section aria-label="Outreach summary" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            <SummaryTile label="Cold emails" value={String(summary.totalColdEmails)} hint="Sent records" />
            <SummaryTile label="LinkedIn DMs" value={String(summary.totalLinkedInDMs)} hint="Sent records" />
            <SummaryTile label="Replies" value={String(summary.totalReplies)} />
            <SummaryTile label="Pending responses" value={String(summary.pendingResponses)} />
            <SummaryTile label="Follow-ups due" value={String(summary.followUpsDue)} hint="Due today or overdue" />
            <SummaryTile
              label="Response rate"
              value={formatRate(summary.responseRate)}
              hint={
                summary.sentTotal === 0
                  ? 'No outreach sent yet'
                  : `${summary.totalReplies} of ${summary.sentTotal} sent`
              }
            />
          </section>

          <div className="flex flex-col gap-3">
            <div className="relative">
              <Search
                size={15}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-text-subtle"
              />
              <Input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search company, contact, subject, notes…"
                aria-label="Search outreach"
                className="pl-8"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 2xl:grid-cols-6">
              <Select
                value={companyFilter}
                aria-label="Filter by company"
                onChange={(event) => setCompanyFilter(event.target.value)}
              >
                <option value="">All companies</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name}
                  </option>
                ))}
              </Select>
              <Select
                value={contactFilter}
                aria-label="Filter by contact person"
                onChange={(event) => setContactFilter(event.target.value)}
              >
                <option value="">All contacts</option>
                {contacts.map((contact) => (
                  <option key={contact.id} value={contact.id}>
                    {contact.name}
                  </option>
                ))}
              </Select>
              <Select
                value={typeFilter}
                aria-label="Filter by outreach type"
                onChange={(event) => setTypeFilter(event.target.value as '' | Outreach['type'])}
              >
                <option value="">All types</option>
                {OUTREACH_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </Select>
              <Select
                value={statusFilter}
                aria-label="Filter by response status"
                onChange={(event) => setStatusFilter(event.target.value as '' | ResponseStatus)}
              >
                <option value="">All response statuses</option>
                {RESPONSE_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </Select>
              <Input
                type="date"
                value={fromDate}
                aria-label="Sent on or after"
                onChange={(event) => setFromDate(event.target.value)}
              />
              <Input
                type="date"
                value={toDate}
                aria-label="Sent on or before"
                onChange={(event) => setToDate(event.target.value)}
              />
            </div>

            <div className="flex items-center justify-between text-xs text-text-muted">
              <p>
                Showing {filtered.length} of {outreach.length} record{outreach.length === 1 ? '' : 's'}
              </p>
              {hasFilters && (
                <button type="button" onClick={clearFilters} className="font-medium text-accent hover:underline">
                  Clear filters
                </button>
              )}
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="No outreach records match your filters"
              description="Try a different search or clear the filters."
              action={<Button onClick={clearFilters}>Clear filters</Button>}
            />
          ) : (
            <>
              {/* Mobile cards */}
              <ul className="flex flex-col gap-2 sm:hidden">
                {filtered.map((record) => (
                  <li key={record.id} className="rounded-lg border border-border bg-surface p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-text">{record.type}</p>
                        <p className="mt-0.5 text-xs text-text-muted">
                          {companyName(record.companyId)}
                          {contactName(record.contactId) ? ` · ${contactName(record.contactId)}` : ''}
                        </p>
                      </div>
                      <Badge tone={RESPONSE_STATUS_TONES[record.responseStatus]}>
                        {record.responseStatus}
                      </Badge>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <dt className="text-text-subtle">Sent</dt>
                        <dd className="text-text">{record.sentAt ? formatDateOnly(record.sentAt) : '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-text-subtle">Follow-up</dt>
                        <dd className="text-text">
                          {record.followUpDate ? formatDateOnly(record.followUpDate) : '—'}
                        </dd>
                      </div>
                    </dl>
                    <div className="mt-3 flex items-center gap-2">
                      <Select
                        aria-label={`Response status for ${record.type} at ${companyName(record.companyId)}`}
                        value={record.responseStatus}
                        disabled={statusBusyId === record.id}
                        onChange={(event) =>
                          void handleStatusChange(record, event.target.value as ResponseStatus)
                        }
                        className="h-8 flex-1 text-xs"
                      >
                        {RESPONSE_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </Select>
                      <Button variant="ghost" size="sm" onClick={() => openEdit(record)} aria-label="Edit outreach">
                        <Pencil size={14} aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setDeleteError(null)
                          setDeleting(record)
                        }}
                        aria-label="Delete outreach"
                        className="hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Tablet and desktop table */}
              <div className="hidden overflow-x-auto rounded-lg border border-border bg-surface sm:block">
                <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs text-text-subtle">
                      <th scope="col" className="px-4 py-2.5 font-medium">Company</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">Contact</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">Type</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">Sent</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">Response</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">Follow-up</th>
                      <th scope="col" className="px-4 py-2.5 text-right font-medium">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((record) => (
                      <tr
                        key={record.id}
                        className="border-b border-border last:border-b-0 hover:bg-surface-muted/60"
                      >
                        <td className="max-w-44 truncate px-4 py-2.5 font-medium text-text">
                          {companyName(record.companyId)}
                        </td>
                        <td className="max-w-36 truncate px-4 py-2.5 text-text-muted">
                          {contactName(record.contactId) ?? '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-text">{record.type}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-text-muted">
                          {record.sentAt ? formatDateOnly(record.sentAt) : '—'}
                        </td>
                        <td className="px-4 py-2.5">
                          <select
                            aria-label={`Response status for ${record.type} at ${companyName(record.companyId)}`}
                            value={record.responseStatus}
                            disabled={statusBusyId === record.id}
                            onChange={(event) =>
                              void handleStatusChange(record, event.target.value as ResponseStatus)
                            }
                            className="h-8 max-w-44 rounded-md border border-border bg-surface px-2 text-xs text-text hover:border-border-strong focus-visible:border-accent disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {RESPONSE_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-xs text-text-muted">
                          {record.followUpDate ? formatDateOnly(record.followUpDate) : '—'}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(record)}
                              className="rounded-md p-1.5 text-text-muted hover:bg-surface-hover hover:text-text"
                              aria-label={`Edit ${record.type} at ${companyName(record.companyId)}`}
                              title="Edit"
                            >
                              <Pencil size={14} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError(null)
                                setDeleting(record)
                              }}
                              className="rounded-md p-1.5 text-text-muted hover:bg-danger-soft hover:text-danger"
                              aria-label={`Delete ${record.type} at ${companyName(record.companyId)}`}
                              title="Delete"
                            >
                              <Trash2 size={14} aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}

      <OutreachFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={() => void reload()}
        outreach={editing}
        companies={companies}
        contacts={contacts}
        applications={applications}
        onCompanyCreated={(company) => setCompanies((previous) => [...previous, company])}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => {
          if (!deleteBusy) setDeleting(null)
        }}
        onConfirm={() => void handleDeleteConfirm()}
        title="Delete outreach record?"
        confirmLabel="Delete outreach"
        danger
        busy={deleteBusy}
        error={deleteError}
      >
        <p>
          This permanently deletes this{' '}
          <span className="font-medium text-text">{deleting?.type.toLowerCase()}</span> record at{' '}
          <span className="font-medium text-text">
            {deleting ? companyName(deleting.companyId) : ''}
          </span>
          . Follow-ups that reference it will be kept without the link. Activity history will be
          kept.
        </p>
      </ConfirmDialog>
    </div>
  )
}
