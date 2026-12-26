import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardList, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import {
  INTERVIEW_TYPES,
  type Application,
  type Company,
  type Interview,
  type InterviewType,
} from '@/types/domain'
import { interviewRepository } from '@/db/repositories/interviews'
import { applicationRepository } from '@/db/repositories/applications'
import { companyRepository } from '@/db/repositories/companies'
import { formatDateTime } from '@/lib/format'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { InterviewFormDialog } from '@/features/interviews/InterviewFormDialog'

type TimeFilter = '' | 'upcoming' | 'past'

export interface InterviewsPanelProps {
  refreshKey?: number
  onChanged?: () => void
}

export function InterviewsPanel({ refreshKey = 0, onChanged }: InterviewsPanelProps) {
  const [interviews, setInterviews] = useState<Interview[]>([])
  const [applications, setApplications] = useState<Application[]>([])
  const [companies, setCompanies] = useState<Company[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search)
  const [typeFilter, setTypeFilter] = useState<'' | InterviewType>('')
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Interview | null>(null)
  const [deleting, setDeleting] = useState<Interview | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      const [interviewList, applicationList, companyList] = await Promise.all([
        interviewRepository.list(),
        applicationRepository.list(),
        companyRepository.list(),
      ])
      setInterviews(interviewList)
      setApplications(applicationList)
      setCompanies(companyList)
      setLoadError(null)
    } catch {
      setLoadError('Could not load interviews from browser storage. Try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload, refreshKey])

  const applicationById = useMemo(
    () => new Map(applications.map((application) => [application.id, application])),
    [applications],
  )
  const companyName = useCallback(
    (companyId: string) =>
      companies.find((company) => company.id === companyId)?.name ?? 'Unknown company',
    [companies],
  )

  const now = new Date().toISOString()

  const filtered = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase()
    const list = interviews.filter((interview) => {
      if (typeFilter && interview.type !== typeFilter) return false
      const upcoming = interview.scheduledAt >= now
      if (timeFilter === 'upcoming' && !upcoming) return false
      if (timeFilter === 'past' && upcoming) return false
      if (!query) return true
      const application = applicationById.get(interview.applicationId)
      const haystack = [
        interview.round,
        interview.type,
        interview.interviewer ?? '',
        interview.outcome ?? '',
        application?.position ?? '',
        application ? companyName(application.companyId) : '',
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(query)
    })
    // Upcoming first (soonest first), then past (most recent first).
    return list.sort((a, b) => {
      const aUpcoming = a.scheduledAt >= now
      const bUpcoming = b.scheduledAt >= now
      if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1
      return aUpcoming
        ? a.scheduledAt.localeCompare(b.scheduledAt)
        : b.scheduledAt.localeCompare(a.scheduledAt)
    })
  }, [interviews, debouncedSearch, typeFilter, timeFilter, applicationById, companyName, now])

  const hasFilters = Boolean(debouncedSearch.trim() || typeFilter || timeFilter)

  function clearFilters() {
    setSearch('')
    setTypeFilter('')
    setTimeFilter('')
  }

  function openCreate() {
    setEditing(null)
    setFormOpen(true)
  }

  function openEdit(interview: Interview) {
    setEditing(interview)
    setFormOpen(true)
  }

  async function handleDeleteConfirm() {
    if (!deleting || deleteBusy) return
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      await interviewRepository.remove(deleting.id)
      setDeleting(null)
      await reload()
      onChanged?.()
    } catch {
      setDeleteError('Could not delete the interview. It is still in your workspace. Try again.')
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight text-text">Interviews</h2>
          <p className="mt-1 text-sm text-text-muted">
            Track interview rounds, preparation checklists, and outcomes.
          </p>
        </div>
        <Button
          variant="primary"
          onClick={openCreate}
          disabled={!loading && applications.length === 0}
        >
          <Plus size={16} aria-hidden="true" />
          Add interview
        </Button>
      </div>

      {!loading && !loadError && applications.length === 0 && (
        <p className="rounded-md border border-border bg-surface px-3 py-2 text-xs text-text-muted">
          Add an application first, then you can schedule interviews for it.{' '}
          <Link to="/applications" className="font-medium text-accent hover:underline">
            Go to Applications
          </Link>
        </p>
      )}

      {loadError ? (
        <EmptyState
          title="Could not load interviews"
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
          Loading interviews…
        </p>
      ) : interviews.length === 0 ? (
        <EmptyState
          icon={<ClipboardList size={28} aria-hidden="true" />}
          title="No interviews yet"
          description="Add an interview round to plan preparation, record questions, and track the outcome."
          action={
            applications.length > 0 ? (
              <Button variant="primary" onClick={openCreate}>
                <Plus size={16} aria-hidden="true" />
                Add interview
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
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
                placeholder="Search company, position, round, interviewer, outcome…"
                aria-label="Search interviews"
                className="pl-8"
              />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:max-w-md">
              <Select
                value={typeFilter}
                aria-label="Filter by interview type"
                onChange={(event) => setTypeFilter(event.target.value as '' | InterviewType)}
              >
                <option value="">All types</option>
                {INTERVIEW_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </Select>
              <Select
                value={timeFilter}
                aria-label="Filter by time"
                onChange={(event) => setTimeFilter(event.target.value as TimeFilter)}
              >
                <option value="">Upcoming and past</option>
                <option value="upcoming">Upcoming</option>
                <option value="past">Past</option>
              </Select>
            </div>
            <div className="flex items-center justify-between text-xs text-text-muted">
              <p>
                Showing {filtered.length} of {interviews.length} interview
                {interviews.length === 1 ? '' : 's'}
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
              title="No interviews match your filters"
              description="Try a different search or clear the filters."
              action={<Button onClick={clearFilters}>Clear filters</Button>}
            />
          ) : (
            <>
              {/* Mobile cards */}
              <ul className="flex flex-col gap-2 sm:hidden">
                {filtered.map((interview) => {
                  const application = applicationById.get(interview.applicationId)
                  const done = interview.checklist.filter((item) => item.done).length
                  const upcoming = interview.scheduledAt >= now
                  return (
                    <li key={interview.id} className="rounded-lg border border-border bg-surface p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-text">
                            {interview.round} · {interview.type}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-text-muted">
                            {application
                              ? `${application.position} — ${companyName(application.companyId)}`
                              : 'Application unavailable'}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEdit(interview)}
                            aria-label={`Edit ${interview.round} interview`}
                          >
                            <Pencil size={14} aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setDeleteError(null)
                              setDeleting(interview)
                            }}
                            aria-label={`Delete ${interview.round} interview`}
                            className="hover:bg-danger-soft hover:text-danger"
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                      <p className="mt-2 text-xs text-text-muted">
                        {formatDateTime(interview.scheduledAt)}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                        <Badge tone={upcoming ? 'accent' : 'neutral'}>
                          {upcoming ? 'Upcoming' : 'Past'}
                        </Badge>
                        {interview.outcome && <Badge tone="success">{interview.outcome}</Badge>}
                        <span className="text-text-subtle">
                          Prep {done}/{interview.checklist.length}
                        </span>
                      </div>
                    </li>
                  )
                })}
              </ul>

              {/* Tablet and desktop table */}
              <div className="hidden overflow-x-auto rounded-lg border border-border bg-surface sm:block">
                <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs text-text-subtle">
                      <th scope="col" className="px-4 py-2.5 font-medium">Interview</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">Application</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">Scheduled</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">Interviewer</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">Outcome</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">Prep</th>
                      <th scope="col" className="px-4 py-2.5 text-right font-medium">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((interview) => {
                      const application = applicationById.get(interview.applicationId)
                      const done = interview.checklist.filter((item) => item.done).length
                      const upcoming = interview.scheduledAt >= now
                      return (
                        <tr
                          key={interview.id}
                          className="border-b border-border last:border-b-0 hover:bg-surface-muted/60"
                        >
                          <td className="px-4 py-2.5">
                            <p className="font-medium text-text">{interview.round}</p>
                            <p className="text-xs text-text-muted">{interview.type}</p>
                          </td>
                          <td className="max-w-56 px-4 py-2.5">
                            {application ? (
                              <>
                                <Link
                                  to={`/applications/${application.id}`}
                                  className="block truncate text-text hover:text-accent"
                                >
                                  {application.position}
                                </Link>
                                <p className="truncate text-xs text-text-muted">
                                  {companyName(application.companyId)}
                                </p>
                              </>
                            ) : (
                              <span className="text-text-muted">—</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5">
                            <p className="text-text-muted">{formatDateTime(interview.scheduledAt)}</p>
                            <Badge tone={upcoming ? 'accent' : 'neutral'} className="mt-1">
                              {upcoming ? 'Upcoming' : 'Past'}
                            </Badge>
                          </td>
                          <td className="max-w-32 truncate px-4 py-2.5 text-text-muted">
                            {interview.interviewer ?? '—'}
                          </td>
                          <td className="max-w-32 truncate px-4 py-2.5 text-text-muted">
                            {interview.outcome ?? '—'}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-xs text-text-muted">
                            {done}/{interview.checklist.length} done
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => openEdit(interview)}
                                className="rounded-md p-1.5 text-text-muted hover:bg-surface-hover hover:text-text"
                                aria-label={`Edit ${interview.round} interview`}
                                title="Edit"
                              >
                                <Pencil size={14} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteError(null)
                                  setDeleting(interview)
                                }}
                                className="rounded-md p-1.5 text-text-muted hover:bg-danger-soft hover:text-danger"
                                aria-label={`Delete ${interview.round} interview`}
                                title="Delete"
                              >
                                <Trash2 size={14} aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}

      <InterviewFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          void reload()
          onChanged?.()
        }}
        interview={editing}
        applications={applications}
        companies={companies}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => {
          if (!deleteBusy) setDeleting(null)
        }}
        onConfirm={() => void handleDeleteConfirm()}
        title={deleting ? `Delete ${deleting.round} interview?` : 'Delete interview?'}
        confirmLabel="Delete interview"
        danger
        busy={deleteBusy}
        error={deleteError}
      >
        <p>
          This permanently deletes the interview record. The application, its other interviews, and
          activity history will be kept.
        </p>
      </ConfirmDialog>
    </div>
  )
}
