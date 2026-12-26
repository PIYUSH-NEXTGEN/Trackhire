import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CalendarClock, Check, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import type {
  Application,
  Company,
  FollowUp,
  Interview,
  Outreach,
} from '@/types/domain'
import { followUpRepository } from '@/db/repositories/followUps'
import { applicationRepository } from '@/db/repositories/applications'
import { outreachRepository } from '@/db/repositories/outreach'
import { interviewRepository } from '@/db/repositories/interviews'
import { companyRepository } from '@/db/repositories/companies'
import { todayLocalDate } from '@/lib/dates'
import { formatDateOnly, formatDateTime } from '@/lib/format'
import { FollowUpFormDialog } from '@/features/followUps/FollowUpFormDialog'

interface FollowUpRowProps {
  followUp: FollowUp
  linked: string | null
  onComplete?: () => void
  onReopen?: () => void
  onEdit: () => void
  onDelete: () => void
  busy: boolean
}

function FollowUpRow({
  followUp,
  linked,
  onComplete,
  onReopen,
  onEdit,
  onDelete,
  busy,
}: FollowUpRowProps) {
  return (
    <li className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <p className="text-sm font-medium text-text">{followUp.title}</p>
        <p className="mt-0.5 text-xs text-text-muted">
          Due {formatDateOnly(followUp.dueAt)}
          {followUp.status === 'completed' && followUp.completedAt
            ? ` · Completed ${formatDateTime(followUp.completedAt)}`
            : ''}
        </p>
        {linked && <p className="mt-0.5 truncate text-xs text-text-subtle">{linked}</p>}
        {followUp.notes && (
          <p className="mt-1 whitespace-pre-wrap text-xs text-text-muted">{followUp.notes}</p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {onComplete && (
          <Button size="sm" onClick={onComplete} disabled={busy}>
            <Check size={14} aria-hidden="true" />
            Complete
          </Button>
        )}
        {onReopen && (
          <Button size="sm" onClick={onReopen} disabled={busy}>
            <RotateCcw size={14} aria-hidden="true" />
            Reopen
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={onEdit}
          aria-label={`Edit follow-up: ${followUp.title}`}
          title="Edit"
        >
          <Pencil size={14} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onDelete}
          aria-label={`Delete follow-up: ${followUp.title}`}
          title="Delete"
          className="hover:bg-danger-soft hover:text-danger"
        >
          <Trash2 size={14} aria-hidden="true" />
        </Button>
      </div>
    </li>
  )
}

function Group({
  title,
  tone,
  count,
  children,
}: {
  title: string
  tone?: 'danger'
  count: number
  children: ReactNode
}) {
  return (
    <div>
      <h3
        className={
          tone === 'danger'
            ? 'flex items-center gap-1.5 text-xs font-semibold text-danger'
            : 'flex items-center gap-1.5 text-xs font-semibold text-text-subtle'
        }
      >
        {title}
        <span className="font-normal">({count})</span>
      </h3>
      <div className="mt-1 divide-y divide-border">{children}</div>
    </div>
  )
}

export function CalendarPage() {
  const [followUps, setFollowUps] = useState<FollowUp[]>([])
  const [applications, setApplications] = useState<Application[]>([])
  const [outreach, setOutreach] = useState<Outreach[]>([])
  const [companies, setCompanies] = useState<Company[]>([])
  const [interviews, setInterviews] = useState<Interview[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<FollowUp | null>(null)
  const [deleting, setDeleting] = useState<FollowUp | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      const [followUpList, applicationList, outreachList, companyList, interviewList] =
        await Promise.all([
          followUpRepository.list(),
          applicationRepository.list(),
          outreachRepository.list(),
          companyRepository.list(),
          interviewRepository.list(),
        ])
      setFollowUps(followUpList)
      setApplications(applicationList)
      setOutreach(outreachList)
      setCompanies(companyList)
      setInterviews(interviewList)
      setLoadError(null)
    } catch {
      setLoadError('Could not load your calendar from browser storage. Try again.')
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
    setEditing(null)
    setFormOpen(true)
    const next = new URLSearchParams(searchParams)
    next.delete('new')
    setSearchParams(next, { replace: true })
  }, [loading, searchParams, setSearchParams])

  const today = todayLocalDate()
  const now = new Date().toISOString()

  const applicationById = useMemo(
    () => new Map(applications.map((application) => [application.id, application])),
    [applications],
  )
  const outreachById = useMemo(
    () => new Map(outreach.map((record) => [record.id, record])),
    [outreach],
  )
  const companyName = useCallback(
    (companyId: string) =>
      companies.find((company) => company.id === companyId)?.name ?? 'Unknown company',
    [companies],
  )

  function linkedLabel(followUp: FollowUp): string | null {
    if (followUp.applicationId) {
      const application = applicationById.get(followUp.applicationId)
      if (application) {
        return `Application: ${application.position} — ${companyName(application.companyId)}`
      }
    }
    if (followUp.outreachId) {
      const record = outreachById.get(followUp.outreachId)
      if (record) return `Outreach: ${record.type} — ${companyName(record.companyId)}`
    }
    return null
  }

  const overdue = followUps.filter((f) => f.status === 'pending' && f.dueAt < today)
  const dueToday = followUps.filter((f) => f.status === 'pending' && f.dueAt === today)
  const upcoming = followUps.filter((f) => f.status === 'pending' && f.dueAt > today)
  const completed = followUps
    .filter((f) => f.status === 'completed')
    .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
  const pendingCount = overdue.length + dueToday.length + upcoming.length

  const upcomingInterviews = interviews
    .filter((interview) => interview.scheduledAt >= now)
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
    .slice(0, 5)

  async function handleStatusChange(followUp: FollowUp, status: 'completed' | 'pending') {
    setActionError(null)
    setBusyId(followUp.id)
    try {
      await followUpRepository.update(followUp.id, { status })
      await reload()
    } catch {
      setActionError('Could not update the follow-up. The previous status is still shown. Try again.')
    } finally {
      setBusyId(null)
    }
  }

  async function handleDeleteConfirm() {
    if (!deleting || deleteBusy) return
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      await followUpRepository.remove(deleting.id)
      setDeleting(null)
      await reload()
    } catch {
      setDeleteError('Could not delete the follow-up. It is still in your workspace. Try again.')
    } finally {
      setDeleteBusy(false)
    }
  }

  function renderRow(followUp: FollowUp, completedView: boolean) {
    return (
      <FollowUpRow
        key={followUp.id}
        followUp={followUp}
        linked={linkedLabel(followUp)}
        busy={busyId === followUp.id}
        onComplete={completedView ? undefined : () => void handleStatusChange(followUp, 'completed')}
        onReopen={completedView ? () => void handleStatusChange(followUp, 'pending') : undefined}
        onEdit={() => {
          setEditing(followUp)
          setFormOpen(true)
        }}
        onDelete={() => {
          setDeleteError(null)
          setDeleting(followUp)
        }}
      />
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Calendar"
        description="Follow-ups and upcoming interviews in one place."
        actions={
          <Button
            variant="primary"
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
          >
            <Plus size={16} aria-hidden="true" />
            Schedule follow-up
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
          title="Could not load the calendar"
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
          Loading calendar…
        </p>
      ) : (
        <>
          <section className="rounded-lg border border-border bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-text">Follow-ups</h2>
              {pendingCount > 0 && <Badge tone="warning">{pendingCount} pending</Badge>}
            </div>

            {followUps.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={<CalendarClock size={26} aria-hidden="true" />}
                  title="No follow-ups yet"
                  description="Schedule a follow-up so you do not forget to check in about an application or outreach message."
                  action={
                    <Button
                      variant="primary"
                      onClick={() => {
                        setEditing(null)
                        setFormOpen(true)
                      }}
                    >
                      <Plus size={16} aria-hidden="true" />
                      Schedule follow-up
                    </Button>
                  }
                />
              </div>
            ) : (
              <div className="mt-4 flex flex-col gap-5">
                {overdue.length > 0 && (
                  <Group title="Overdue" tone="danger" count={overdue.length}>
                    {overdue.map((followUp) => renderRow(followUp, false))}
                  </Group>
                )}
                <Group title="Due today" count={dueToday.length}>
                  {dueToday.length === 0 ? (
                    <p className="py-2 text-sm text-text-muted">Nothing due today.</p>
                  ) : (
                    dueToday.map((followUp) => renderRow(followUp, false))
                  )}
                </Group>
                <Group title="Upcoming" count={upcoming.length}>
                  {upcoming.length === 0 ? (
                    <p className="py-2 text-sm text-text-muted">No upcoming follow-ups.</p>
                  ) : (
                    upcoming.map((followUp) => renderRow(followUp, false))
                  )}
                </Group>
                {completed.length > 0 && (
                  <Group title="Completed" count={completed.length}>
                    {completed.slice(0, 10).map((followUp) => renderRow(followUp, true))}
                    {completed.length > 10 && (
                      <p className="pt-2 text-xs text-text-subtle">
                        Showing the 10 most recent completed follow-ups.
                      </p>
                    )}
                  </Group>
                )}
              </div>
            )}
          </section>

          <section className="rounded-lg border border-border bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-text">Upcoming interviews</h2>
              <Link to="/dashboard?tab=interviews" className="text-xs font-medium text-accent hover:underline">
                Manage interviews
              </Link>
            </div>
            {upcomingInterviews.length === 0 ? (
              <p className="mt-3 text-sm text-text-muted">No upcoming interviews.</p>
            ) : (
              <ul className="mt-3 flex flex-col divide-y divide-border">
                {upcomingInterviews.map((interview) => {
                  const application = applicationById.get(interview.applicationId)
                  return (
                    <li key={interview.id} className="py-2.5 first:pt-0 last:pb-0">
                      <p className="text-sm font-medium text-text">
                        {interview.round} · {interview.type}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-text-muted">
                        {application
                          ? `${application.position} — ${companyName(application.companyId)}`
                          : 'Application unavailable'}
                      </p>
                      <p className="mt-0.5 text-xs text-text-subtle">
                        {formatDateTime(interview.scheduledAt)}
                      </p>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </>
      )}

      <FollowUpFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={() => void reload()}
        followUp={editing}
        applications={applications}
        outreach={outreach}
        companies={companies}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => {
          if (!deleteBusy) setDeleting(null)
        }}
        onConfirm={() => void handleDeleteConfirm()}
        title="Delete follow-up?"
        confirmLabel="Delete follow-up"
        danger
        busy={deleteBusy}
        error={deleteError}
      >
        <p>
          This permanently deletes the follow-up{' '}
          <span className="font-medium text-text">{deleting?.title}</span>. Linked applications and
          outreach records will be kept. Activity history will be kept.
        </p>
      </ConfirmDialog>
    </div>
  )
}
