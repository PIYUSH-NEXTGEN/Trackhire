import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Building2, Pencil, Plus, Search, Trash2, Users } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import type { Application, Company, Contact, Outreach } from '@/types/domain'
import { companyRepository } from '@/db/repositories/companies'
import { contactRepository } from '@/db/repositories/contacts'
import { applicationRepository } from '@/db/repositories/applications'
import { outreachRepository } from '@/db/repositories/outreach'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { CompanyFormDialog } from '@/features/contacts/CompanyFormDialog'
import { ContactFormDialog } from '@/features/contacts/ContactFormDialog'
import { RepositoryError } from '@/db/repositories/errors'

type Tab = 'contacts' | 'companies'
type DeleteTarget =
  | { kind: 'contact'; record: Contact }
  | { kind: 'company'; record: Company }
  | null

export interface ContactsPanelProps {
  refreshKey?: number
  onChanged?: () => void
}

export function ContactsPanel({ refreshKey = 0, onChanged }: ContactsPanelProps) {
  const [tab, setTab] = useState<Tab>('contacts')
  const [contacts, setContacts] = useState<Contact[]>([])
  const [companies, setCompanies] = useState<Company[]>([])
  const [applications, setApplications] = useState<Application[]>([])
  const [outreach, setOutreach] = useState<Outreach[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search)

  const [contactFormOpen, setContactFormOpen] = useState(false)
  const [editingContact, setEditingContact] = useState<Contact | null>(null)
  const [companyFormOpen, setCompanyFormOpen] = useState(false)
  const [editingCompany, setEditingCompany] = useState<Company | null>(null)

  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      const [contactList, companyList, applicationList, outreachList] = await Promise.all([
        contactRepository.list(),
        companyRepository.list(),
        applicationRepository.list(),
        outreachRepository.list(),
      ])
      setContacts(contactList)
      setCompanies(companyList)
      setApplications(applicationList)
      setOutreach(outreachList)
      setLoadError(null)
    } catch {
      setLoadError('Could not load contacts and companies from browser storage. Try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload, refreshKey])

  const [searchParams, setSearchParams] = useSearchParams()
  useEffect(() => {
    if (loading || searchParams.get('new') !== '1') return
    setTab('contacts')
    setEditingContact(null)
    setContactFormOpen(true)
    const next = new URLSearchParams(searchParams)
    next.delete('new')
    setSearchParams(next, { replace: true })
  }, [loading, searchParams, setSearchParams])

  const companyMap = useMemo(
    () => new Map(companies.map((company) => [company.id, company.name])),
    [companies],
  )
  const companyName = useCallback(
    (companyId: string | undefined) => (companyId ? (companyMap.get(companyId) ?? 'Unknown company') : '—'),
    [companyMap],
  )

  const counts = useMemo(() => {
    const outreachByContact = new Map<string, number>()
    const outreachByCompany = new Map<string, number>()
    const appsByCompany = new Map<string, number>()
    const contactsByCompany = new Map<string, number>()
    for (const record of outreach) {
      if (record.contactId) {
        outreachByContact.set(record.contactId, (outreachByContact.get(record.contactId) ?? 0) + 1)
      }
      outreachByCompany.set(record.companyId, (outreachByCompany.get(record.companyId) ?? 0) + 1)
    }
    for (const application of applications) {
      appsByCompany.set(application.companyId, (appsByCompany.get(application.companyId) ?? 0) + 1)
    }
    for (const contact of contacts) {
      if (contact.companyId) {
        contactsByCompany.set(contact.companyId, (contactsByCompany.get(contact.companyId) ?? 0) + 1)
      }
    }
    return { outreachByContact, outreachByCompany, appsByCompany, contactsByCompany }
  }, [contacts, applications, outreach])

  const query = debouncedSearch.trim().toLowerCase()

  const filteredContacts = useMemo(() => {
    if (!query) return contacts
    return contacts.filter((contact) =>
      [contact.name, contact.designation ?? '', contact.email ?? '', companyName(contact.companyId)]
        .join(' ')
        .toLowerCase()
        .includes(query),
    )
  }, [contacts, query, companyName])

  const filteredCompanies = useMemo(() => {
    if (!query) return companies
    return companies.filter((company) =>
      [company.name, company.industry ?? '', company.location ?? '']
        .join(' ')
        .toLowerCase()
        .includes(query),
    )
  }, [companies, query])

  function switchTab(next: Tab) {
    setTab(next)
    setSearch('')
  }

  function openAdd() {
    if (tab === 'contacts') {
      setEditingContact(null)
      setContactFormOpen(true)
    } else {
      setEditingCompany(null)
      setCompanyFormOpen(true)
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget || deleteBusy) return
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      if (deleteTarget.kind === 'contact') {
        await contactRepository.remove(deleteTarget.record.id)
      } else {
        await companyRepository.remove(deleteTarget.record.id)
      }
      setDeleteTarget(null)
      await reload()
      onChanged?.()
    } catch (error) {
      if (error instanceof RepositoryError) {
        setDeleteError(error.message)
      } else {
        setDeleteError('Could not delete the record. It is still in your workspace. Try again.')
      }
    } finally {
      setDeleteBusy(false)
    }
  }

  const deleteTitle =
    deleteTarget?.kind === 'contact'
      ? `Delete ${deleteTarget.record.name}?`
      : deleteTarget?.kind === 'company'
        ? `Delete ${deleteTarget.record.name}?`
        : 'Delete record?'

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight text-text">Contacts</h2>
          <p className="mt-1 text-sm text-text-muted">
            Companies, recruiters, and people you contacted.
          </p>
        </div>
        <Button variant="primary" onClick={openAdd}>
          <Plus size={16} aria-hidden="true" />
          {tab === 'contacts' ? 'Add contact' : 'Add company'}
        </Button>
      </div>

      <div
        role="tablist"
        aria-label="Contacts and companies"
        className="flex w-fit rounded-md border border-border bg-surface p-0.5"
      >
        <button
          type="button"
          role="tab"
          id="tab-contacts"
          aria-selected={tab === 'contacts'}
          aria-controls="panel-contacts"
          onClick={() => switchTab('contacts')}
          className={
            tab === 'contacts'
              ? 'inline-flex h-8 items-center gap-1.5 rounded bg-accent-soft px-3 text-xs font-medium text-accent'
              : 'inline-flex h-8 items-center gap-1.5 rounded px-3 text-xs font-medium text-text-muted hover:text-text'
          }
        >
          <Users size={14} aria-hidden="true" />
          Contacts ({contacts.length})
        </button>
        <button
          type="button"
          role="tab"
          id="tab-companies"
          aria-selected={tab === 'companies'}
          aria-controls="panel-companies"
          onClick={() => switchTab('companies')}
          className={
            tab === 'companies'
              ? 'inline-flex h-8 items-center gap-1.5 rounded bg-accent-soft px-3 text-xs font-medium text-accent'
              : 'inline-flex h-8 items-center gap-1.5 rounded px-3 text-xs font-medium text-text-muted hover:text-text'
          }
        >
          <Building2 size={14} aria-hidden="true" />
          Companies ({companies.length})
        </button>
      </div>

      {loadError ? (
        <EmptyState
          title="Could not load contacts"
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
          Loading contacts…
        </p>
      ) : (
        <div
          id={tab === 'contacts' ? 'panel-contacts' : 'panel-companies'}
          role="tabpanel"
          aria-labelledby={tab === 'contacts' ? 'tab-contacts' : 'tab-companies'}
          className="flex flex-col gap-4"
        >
          <div className="relative max-w-md">
            <Search
              size={15}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-text-subtle"
            />
            <Input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={tab === 'contacts' ? 'Search name, company, email…' : 'Search company, industry, location…'}
              aria-label={tab === 'contacts' ? 'Search contacts' : 'Search companies'}
              className="pl-8"
            />
          </div>

          {tab === 'contacts' ? (
            contacts.length === 0 ? (
              <EmptyState
                icon={<Users size={28} aria-hidden="true" />}
                title="No contacts yet"
                description="Add recruiters, hiring managers, or referrals. You can link them to outreach records."
                action={
                  <Button
                    variant="primary"
                    onClick={() => {
                      setEditingContact(null)
                      setContactFormOpen(true)
                    }}
                  >
                    <Plus size={16} aria-hidden="true" />
                    Add contact
                  </Button>
                }
              />
            ) : filteredContacts.length === 0 ? (
              <EmptyState
                title="No contacts match your search"
                description="Try a different search."
                action={<Button onClick={() => setSearch('')}>Clear search</Button>}
              />
            ) : (
              <>
                {/* Mobile cards */}
                <ul className="flex flex-col gap-2 sm:hidden">
                  {filteredContacts.map((contact) => (
                    <li key={contact.id} className="rounded-lg border border-border bg-surface p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-text">{contact.name}</p>
                          <p className="mt-0.5 truncate text-xs text-text-muted">
                            {[contact.designation, companyName(contact.companyId)]
                              .filter((part) => part && part !== '—')
                              .join(' · ') || 'No designation'}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingContact(contact)
                              setContactFormOpen(true)
                            }}
                            aria-label={`Edit ${contact.name}`}
                          >
                            <Pencil size={14} aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setDeleteError(null)
                              setDeleteTarget({ kind: 'contact', record: contact })
                            }}
                            aria-label={`Delete ${contact.name}`}
                            className="hover:bg-danger-soft hover:text-danger"
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                      {contact.email && <p className="mt-2 truncate text-xs text-text-muted">{contact.email}</p>}
                      <p className="mt-1 text-xs text-text-subtle">
                        {counts.outreachByContact.get(contact.id) ?? 0} outreach record
                        {(counts.outreachByContact.get(contact.id) ?? 0) === 1 ? '' : 's'}
                      </p>
                    </li>
                  ))}
                </ul>

                {/* Tablet and desktop table */}
                <div className="hidden overflow-x-auto rounded-lg border border-border bg-surface sm:block">
                  <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-border text-xs text-text-subtle">
                        <th scope="col" className="px-4 py-2.5 font-medium">Name</th>
                        <th scope="col" className="px-4 py-2.5 font-medium">Designation</th>
                        <th scope="col" className="px-4 py-2.5 font-medium">Company</th>
                        <th scope="col" className="px-4 py-2.5 font-medium">Email</th>
                        <th scope="col" className="px-4 py-2.5 font-medium">Outreach</th>
                        <th scope="col" className="px-4 py-2.5 text-right font-medium">
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredContacts.map((contact) => (
                        <tr
                          key={contact.id}
                          className="border-b border-border last:border-b-0 hover:bg-surface-muted/60"
                        >
                          <td className="max-w-44 truncate px-4 py-2.5 font-medium text-text">{contact.name}</td>
                          <td className="max-w-40 truncate px-4 py-2.5 text-text-muted">
                            {contact.designation ?? '—'}
                          </td>
                          <td className="max-w-44 truncate px-4 py-2.5 text-text-muted">
                            {companyName(contact.companyId)}
                          </td>
                          <td className="max-w-52 truncate px-4 py-2.5 text-text-muted">
                            {contact.email ?? '—'}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-text-muted">
                            {counts.outreachByContact.get(contact.id) ?? 0}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingContact(contact)
                                  setContactFormOpen(true)
                                }}
                                className="rounded-md p-1.5 text-text-muted hover:bg-surface-hover hover:text-text"
                                aria-label={`Edit ${contact.name}`}
                                title="Edit"
                              >
                                <Pencil size={14} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteError(null)
                                  setDeleteTarget({ kind: 'contact', record: contact })
                                }}
                                className="rounded-md p-1.5 text-text-muted hover:bg-danger-soft hover:text-danger"
                                aria-label={`Delete ${contact.name}`}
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
            )
          ) : companies.length === 0 ? (
            <EmptyState
              icon={<Building2 size={28} aria-hidden="true" />}
              title="No companies yet"
              description="Add the companies you apply to or contact. Applications, contacts, and outreach link back to them."
              action={
                <Button
                  variant="primary"
                  onClick={() => {
                    setEditingCompany(null)
                    setCompanyFormOpen(true)
                  }}
                >
                  <Plus size={16} aria-hidden="true" />
                  Add company
                </Button>
              }
            />
          ) : filteredCompanies.length === 0 ? (
            <EmptyState
              title="No companies match your search"
              description="Try a different search."
              action={<Button onClick={() => setSearch('')}>Clear search</Button>}
            />
          ) : (
            <>
              {/* Mobile cards */}
              <ul className="flex flex-col gap-2 sm:hidden">
                {filteredCompanies.map((company) => (
                  <li key={company.id} className="rounded-lg border border-border bg-surface p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-text">{company.name}</p>
                        <p className="mt-0.5 truncate text-xs text-text-muted">
                          {[company.industry, company.location]
                            .filter(Boolean)
                            .join(' · ') || 'No industry or location'}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingCompany(company)
                            setCompanyFormOpen(true)
                          }}
                          aria-label={`Edit ${company.name}`}
                        >
                          <Pencil size={14} aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setDeleteError(null)
                            setDeleteTarget({ kind: 'company', record: company })
                          }}
                          aria-label={`Delete ${company.name}`}
                          className="hover:bg-danger-soft hover:text-danger"
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                    <p className="mt-2 text-xs text-text-subtle">
                      {counts.appsByCompany.get(company.id) ?? 0} application
                      {(counts.appsByCompany.get(company.id) ?? 0) === 1 ? '' : 's'} ·{' '}
                      {counts.contactsByCompany.get(company.id) ?? 0} contact
                      {(counts.contactsByCompany.get(company.id) ?? 0) === 1 ? '' : 's'} ·{' '}
                      {counts.outreachByCompany.get(company.id) ?? 0} outreach
                    </p>
                  </li>
                ))}
              </ul>

              {/* Tablet and desktop table */}
              <div className="hidden overflow-x-auto rounded-lg border border-border bg-surface sm:block">
                <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs text-text-subtle">
                      <th scope="col" className="px-4 py-2.5 font-medium">Company</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">Industry</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">Location</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">Applications</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">Contacts</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">Outreach</th>
                      <th scope="col" className="px-4 py-2.5 text-right font-medium">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCompanies.map((company) => (
                      <tr
                        key={company.id}
                        className="border-b border-border last:border-b-0 hover:bg-surface-muted/60"
                      >
                        <td className="max-w-52 truncate px-4 py-2.5 font-medium text-text">{company.name}</td>
                        <td className="max-w-36 truncate px-4 py-2.5 text-text-muted">
                          {company.industry ?? '—'}
                        </td>
                        <td className="max-w-40 truncate px-4 py-2.5 text-text-muted">
                          {company.location ?? '—'}
                        </td>
                        <td className="px-4 py-2.5 text-text-muted">
                          {counts.appsByCompany.get(company.id) ?? 0}
                        </td>
                        <td className="px-4 py-2.5 text-text-muted">
                          {counts.contactsByCompany.get(company.id) ?? 0}
                        </td>
                        <td className="px-4 py-2.5 text-text-muted">
                          {counts.outreachByCompany.get(company.id) ?? 0}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCompany(company)
                                setCompanyFormOpen(true)
                              }}
                              className="rounded-md p-1.5 text-text-muted hover:bg-surface-hover hover:text-text"
                              aria-label={`Edit ${company.name}`}
                              title="Edit"
                            >
                              <Pencil size={14} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError(null)
                                setDeleteTarget({ kind: 'company', record: company })
                              }}
                              className="rounded-md p-1.5 text-text-muted hover:bg-danger-soft hover:text-danger"
                              aria-label={`Delete ${company.name}`}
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
        </div>
      )}

      <ContactFormDialog
        open={contactFormOpen}
        onClose={() => setContactFormOpen(false)}
        onSaved={() => {
          void reload()
          onChanged?.()
        }}
        contact={editingContact}
        companies={companies}
      />

      <CompanyFormDialog
        open={companyFormOpen}
        onClose={() => setCompanyFormOpen(false)}
        onSaved={() => {
          void reload()
          onChanged?.()
        }}
        company={editingCompany}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleteBusy) setDeleteTarget(null)
        }}
        onConfirm={() => void handleDeleteConfirm()}
        title={deleteTitle}
        confirmLabel={deleteTarget?.kind === 'contact' ? 'Delete contact' : 'Delete company'}
        danger
        busy={deleteBusy}
        error={deleteError}
      >
        {deleteTarget?.kind === 'contact' ? (
          <p>
            This permanently deletes the contact{' '}
            <span className="font-medium text-text">{deleteTarget.record.name}</span>. Outreach
            records that reference this contact will be kept without the link. Activity history
            will be kept.
          </p>
        ) : deleteTarget?.kind === 'company' ? (
          <p>
            This deletes the company{' '}
            <span className="font-medium text-text">{deleteTarget.record.name}</span>. A company
            can only be deleted when no applications, contacts, or outreach records are linked to
            it.
          </p>
        ) : null}
      </ConfirmDialog>
    </div>
  )
}
