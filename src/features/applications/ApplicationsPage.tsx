import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Briefcase, LayoutList, Plus, Search, Table2 } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import {
  APPLICATION_STATUSES,
  EMPLOYMENT_TYPES,
  type Application,
  type ApplicationStatus,
  type Company,
  type EmploymentType,
  type ResumeVersion,
} from '@/types/domain'
import { applicationRepository } from '@/db/repositories/applications'
import { companyRepository } from '@/db/repositories/companies'
import { resumeVersionRepository } from '@/db/repositories/resumeVersions'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { ApplicationCollection } from '@/features/applications/ApplicationCollection'
import { ApplicationFormDialog } from '@/features/applications/ApplicationFormDialog'
import { cn } from '@/lib/cn'

export function ApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([])
  const [companies, setCompanies] = useState<Company[]>([])
  const [resumeVersions, setResumeVersions] = useState<ResumeVersion[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search)
  const [statusFilter, setStatusFilter] = useState<'' | ApplicationStatus>('')
  const [sourceFilter, setSourceFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState<'' | EmploymentType>('')
  const [view, setView] = useState<'table' | 'list'>('table')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Application | null>(null)
  const [deleting, setDeleting] = useState<Application | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      const [apps, companyList, resumes] = await Promise.all([
        applicationRepository.list(),
        companyRepository.list(),
        resumeVersionRepository.list(),
      ])
      setApplications(apps)
      setCompanies(companyList)
      setResumeVersions(resumes)
      setLoadError(null)
    } catch {
      setLoadError('Could not load applications from browser storage. Try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  const [searchParams, setSearchParams] = useSearchParams()
  useEffect(() => {
    if (loading) return
    const wantsNew = searchParams.get('new') === '1'
    const wantsSearch = searchParams.get('focus') === 'search'
    if (!wantsNew && !wantsSearch) return
    if (wantsNew) {
      setEditing(null)
      setFormOpen(true)
    }
    const next = new URLSearchParams(searchParams)
    next.delete('new')
    next.delete('focus')
    setSearchParams(next, { replace: true })
    if (wantsSearch && !wantsNew) {
      window.requestAnimationFrame(() => {
        const field = document.getElementById('application-search')
        if (field instanceof HTMLInputElement) {
          field.focus()
          field.select()
        }
      })
    }
  }, [loading, searchParams, setSearchParams])

  const companyMap = useMemo(
    () => new Map(companies.map((company) => [company.id, company.name])),
    [companies],
  )
  const companyName = useCallback(
    (companyId: string) => companyMap.get(companyId) ?? 'Unknown company',
    [companyMap],
  )

  const sources = useMemo(() => {
    const set = new Set<string>()
    for (const application of applications) {
      if (application.source) set.add(application.source)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [applications])

  const filtered = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase()
    return applications.filter((application) => {
      if (statusFilter && application.status !== statusFilter) return false
      if (sourceFilter && application.source !== sourceFilter) return false
      if (typeFilter && application.employmentType !== typeFilter) return false
      if (!query) return true
      const haystack = [
        application.position,
        companyName(application.companyId),
        application.location ?? '',
        application.source ?? '',
        application.notes ?? '',
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(query)
    })
  }, [applications, debouncedSearch, statusFilter, sourceFilter, typeFilter, companyName])

  const hasFilters = Boolean(debouncedSearch.trim() || statusFilter || sourceFilter || typeFilter)

  function clearFilters() {
    setSearch('')
    setStatusFilter('')
    setSourceFilter('')
    setTypeFilter('')
  }

  function openCreate() {
    setEditing(null)
    setFormOpen(true)
  }

  function openEdit(application: Application) {
    setEditing(application)
    setFormOpen(true)
  }

  async function handleStatusChange(application: Application, status: ApplicationStatus) {
    if (status === application.status) return
    setActionError(null)
    setStatusBusyId(application.id)
    try {
      await applicationRepository.update(application.id, { status })
      await reload()
    } catch {
      setActionError('Could not update the status. The previous status is still shown. Try again.')
    } finally {
      setStatusBusyId(null)
    }
  }

  async function handleDeleteConfirm() {
    if (!deleting || deleteBusy) return
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      await applicationRepository.remove(deleting.id)
      setDeleting(null)
      await reload()
    } catch {
      setDeleteError('Could not delete the application. It is still in your workspace. Try again.')
    } finally {
      setDeleteBusy(false)
    }
  }

  const deleteInterviewNote =
    'Its interviews will be deleted. Related outreach and follow-ups will be kept without the application link. Activity history will be kept.'

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Applications"
        description="Track every job application from interested to offer or rejection."
        actions={
          <Button variant="primary" onClick={openCreate}>
            <Plus size={16} aria-hidden="true" />
            Add application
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
          title="Could not load applications"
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
          Loading applications…
        </p>
      ) : applications.length === 0 ? (
        <EmptyState
          icon={<Briefcase size={28} aria-hidden="true" />}
          title="No applications yet"
          description="Add your first job application. TrackHire keeps the record in this browser and uses it for dashboard statistics."
          action={
            <Button variant="primary" onClick={openCreate}>
              <Plus size={16} aria-hidden="true" />
              Add application
            </Button>
          }
        />
      ) : (
        <>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search
                  size={15}
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-text-subtle"
                />
                <Input
                  id="application-search"
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search company, position, location, notes…"
                  aria-label="Search applications"
                  className="pl-8"
                />
              </div>
              <div className="flex items-center gap-2">
                <div role="group" aria-label="View mode" className="flex rounded-md border border-border bg-surface p-0.5">
                  <button
                    type="button"
                    aria-pressed={view === 'table'}
                    onClick={() => setView('table')}
                    className={cn(
                      'inline-flex h-8 items-center gap-1.5 rounded px-2.5 text-xs font-medium transition-colors',
                      view === 'table' ? 'bg-accent-soft text-accent' : 'text-text-muted hover:text-text',
                    )}
                  >
                    <Table2 size={14} aria-hidden="true" />
                    Table
                  </button>
                  <button
                    type="button"
                    aria-pressed={view === 'list'}
                    onClick={() => setView('list')}
                    className={cn(
                      'inline-flex h-8 items-center gap-1.5 rounded px-2.5 text-xs font-medium transition-colors',
                      view === 'list' ? 'bg-accent-soft text-accent' : 'text-text-muted hover:text-text',
                    )}
                  >
                    <LayoutList size={14} aria-hidden="true" />
                    List
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Select
                value={statusFilter}
                aria-label="Filter by status"
                onChange={(event) => setStatusFilter(event.target.value as '' | ApplicationStatus)}
              >
                <option value="">All statuses</option>
                {APPLICATION_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </Select>
              <Select
                value={sourceFilter}
                aria-label="Filter by source"
                onChange={(event) => setSourceFilter(event.target.value)}
              >
                <option value="">All sources</option>
                {sources.map((source) => (
                  <option key={source} value={source}>
                    {source}
                  </option>
                ))}
              </Select>
              <Select
                value={typeFilter}
                aria-label="Filter by employment type"
                onChange={(event) => setTypeFilter(event.target.value as '' | EmploymentType)}
              >
                <option value="">All employment types</option>
                {EMPLOYMENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex items-center justify-between text-xs text-text-muted">
              <p>
                Showing {filtered.length} of {applications.length} application
                {applications.length === 1 ? '' : 's'}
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
              title="No applications match your filters"
              description="Try a different search or clear the filters."
              action={<Button onClick={clearFilters}>Clear filters</Button>}
            />
          ) : (
            <ApplicationCollection
              applications={filtered}
              companyName={companyName}
              onStatusChange={(application, status) => void handleStatusChange(application, status)}
              onEdit={openEdit}
              onDelete={(application) => {
                setDeleteError(null)
                setDeleting(application)
              }}
              statusBusyId={statusBusyId}
              view={view}
            />
          )}
        </>
      )}

      <ApplicationFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={() => void reload()}
        application={editing}
        companies={companies}
        resumeVersions={resumeVersions}
        onCompanyCreated={(company) => setCompanies((previous) => [...previous, company])}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => {
          if (!deleteBusy) setDeleting(null)
        }}
        onConfirm={() => void handleDeleteConfirm()}
        title={deleting ? `Delete ${deleting.position}?` : 'Delete application?'}
        confirmLabel="Delete application"
        danger
        busy={deleteBusy}
        error={deleteError}
      >
        <p>
          This permanently deletes the application at{' '}
          <span className="font-medium text-text">
            {deleting ? companyName(deleting.companyId) : ''}
          </span>
          . {deleteInterviewNote}
        </p>
      </ConfirmDialog>
    </div>
  )
}
