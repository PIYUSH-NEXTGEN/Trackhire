import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ExternalLink, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import type {
  ActivityEvent,
  Application,
  ApplicationStatus,
  Company,
  FollowUp,
  Interview,
  Outreach,
  ResumeVersion,
} from '@/types/domain'
import { applicationRepository } from '@/db/repositories/applications'
import { companyRepository } from '@/db/repositories/companies'
import { resumeVersionRepository } from '@/db/repositories/resumeVersions'
import { outreachRepository } from '@/db/repositories/outreach'
import { interviewRepository } from '@/db/repositories/interviews'
import { followUpRepository } from '@/db/repositories/followUps'
import { activityEventRepository } from '@/db/repositories/activityEvents'
import { formatDateOnly, formatDateTime, formatSalary } from '@/lib/format'
import { safeUrl } from '@/lib/url'
import { StatusSelect } from '@/features/applications/StatusSelect'
import { ApplicationFormDialog } from '@/features/applications/ApplicationFormDialog'
import {
  FOLLOW_UP_STATUS_TONES,
  RESPONSE_STATUS_TONES,
} from '@/features/applications/statusMeta'

interface DetailData {
  application: Application
  company?: Company
  outreach: Outreach[]
  interviews: Interview[]
  followUps: FollowUp[]
  events: ActivityEvent[]
  companies: Company[]
  resumeVersions: ResumeVersion[]
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      <h2 className="text-sm font-semibold text-text">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  )
}

function DetailItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-text-subtle">{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-text">{children}</dd>
    </div>
  )
}

export function ApplicationDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [data, setData] = useState<DetailData | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const [formOpen, setFormOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [statusBusy, setStatusBusy] = useState(false)

  const reload = useCallback(async () => {
    if (!id) {
      setNotFound(true)
      setLoading(false)
      return
    }
    try {
      const application = await applicationRepository.get(id)
      if (!application) {
        setNotFound(true)
        setLoading(false)
        return
      }
      const [company, outreach, interviews, followUps, events, companies, resumeVersions] =
        await Promise.all([
          companyRepository.get(application.companyId),
          outreachRepository.listByApplication(id),
          interviewRepository.listByApplication(id),
          followUpRepository.listByApplication(id),
          activityEventRepository.listByEntity('application', id),
          companyRepository.list(),
          resumeVersionRepository.list(),
        ])
      setData({
        application,
        company,
        outreach: outreach.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        interviews: interviews.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)),
        followUps: followUps.sort((a, b) => a.dueAt.localeCompare(b.dueAt)),
        events,
        companies,
        resumeVersions,
      })
      setNotFound(false)
      setLoadError(null)
    } catch {
      setLoadError('Could not load this application from browser storage. Try again.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    setLoading(true)
    void reload()
  }, [reload])

  const resumeName = useMemo(() => {
    if (!data?.application.resumeVersionId) return null
    return (
      data.resumeVersions.find((resume) => resume.id === data.application.resumeVersionId)?.name ??
      null
    )
  }, [data])

  const statusHistory = useMemo(
    () => (data ? data.events.filter((event) => event.eventType === 'application.status_changed') : []),
    [data],
  )

  async function handleStatusChange(status: ApplicationStatus) {
    if (!data || status === data.application.status) return
    setActionError(null)
    setStatusBusy(true)
    try {
      await applicationRepository.update(data.application.id, { status })
      await reload()
    } catch {
      setActionError('Could not update the status. The previous status is still shown. Try again.')
    } finally {
      setStatusBusy(false)
    }
  }

  async function handleDeleteConfirm() {
    if (!data || deleteBusy) return
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      await applicationRepository.remove(data.application.id)
      navigate('/applications')
    } catch {
      setDeleteError('Could not delete the application. It is still in your workspace. Try again.')
      setDeleteBusy(false)
    }
  }

  if (loading) {
    return (
      <p role="status" className="py-10 text-center text-sm text-text-muted">
        Loading application…
      </p>
    )
  }

  if (notFound) {
    return (
      <EmptyState
        title="Application not found"
        description="This application does not exist or was deleted."
        action={
          <Link
            to="/applications"
            className="inline-flex h-9 items-center rounded-md bg-accent px-3.5 text-sm font-medium text-accent-text hover:bg-accent-hover"
          >
            Back to applications
          </Link>
        }
      />
    )
  }

  if (loadError || !data) {
    return (
      <EmptyState
        title="Could not load application"
        description={loadError ?? 'An unexpected error occurred.'}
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
    )
  }

  const { application, company } = data
  const jobUrl = safeUrl(application.jobUrl)

  return (
    <div className="flex flex-col gap-6">
      <Link
        to="/applications"
        className="inline-flex w-fit items-center gap-1.5 text-xs text-text-muted hover:text-text"
      >
        <ArrowLeft size={14} aria-hidden="true" />
        Back to applications
      </Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-text">{application.position}</h1>
          <p className="mt-1 text-sm text-text-muted">{company?.name ?? 'Unknown company'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusSelect
            value={application.status}
            label="Application status"
            disabled={statusBusy}
            onChange={(status) => void handleStatusChange(status)}
            className="h-9 max-w-none text-sm sm:min-w-52"
          />
          <Button onClick={() => setFormOpen(true)}>
            <Pencil size={14} aria-hidden="true" />
            Edit
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setDeleteError(null)
              setDeleteOpen(true)
            }}
            className="text-danger hover:bg-danger-soft"
          >
            <Trash2 size={14} aria-hidden="true" />
            Delete
          </Button>
        </div>
      </div>

      {actionError && (
        <p
          role="alert"
          className="rounded-md border border-danger/40 bg-danger-soft px-3 py-2 text-xs text-danger"
        >
          {actionError}
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Section title="Job details">
            <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
              <DetailItem label="Company">{company?.name ?? 'Unknown company'}</DetailItem>
              <DetailItem label="Application date">
                {formatDateOnly(application.applicationDate)}
              </DetailItem>
              <DetailItem label="Location">{application.location ?? '—'}</DetailItem>
              <DetailItem label="Work arrangement">
                {application.workArrangement ?? '—'}
              </DetailItem>
              <DetailItem label="Employment type">
                {application.employmentType ?? '—'}
              </DetailItem>
              <DetailItem label="Salary / stipend">
                {formatSalary(application.salary, application.currency)}
              </DetailItem>
              <DetailItem label="Source">{application.source ?? '—'}</DetailItem>
              <DetailItem label="Resume version">{resumeName ?? '—'}</DetailItem>
              <DetailItem label="Job posting link">
                {jobUrl ? (
                  <a
                    href={jobUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1 text-accent hover:underline"
                  >
                    Open job posting
                    <ExternalLink size={13} aria-hidden="true" />
                  </a>
                ) : application.jobUrl ? (
                  <span className="text-text-muted">Not a valid link</span>
                ) : (
                  '—'
                )}
              </DetailItem>
              <DetailItem label="Last updated">
                {formatDateTime(application.updatedAt)}
              </DetailItem>
            </dl>
          </Section>

          <Section title="Notes">
            {application.notes ? (
              <p className="whitespace-pre-wrap text-sm text-text">{application.notes}</p>
            ) : (
              <p className="text-sm text-text-muted">No notes yet. Use Edit to add notes.</p>
            )}
          </Section>

          <Section title="Activity timeline">
            {data.events.length === 0 ? (
              <p className="text-sm text-text-muted">No activity recorded yet.</p>
            ) : (
              <ol className="relative ml-1.5 flex flex-col gap-4 border-l border-border pl-4">
                {data.events.map((event) => (
                  <li key={event.id} className="relative">
                    <span
                      className="absolute top-1.5 -left-[21px] h-2 w-2 rounded-full bg-accent"
                      aria-hidden="true"
                    />
                    <p className="text-sm text-text">{event.description}</p>
                    <p className="mt-0.5 text-xs text-text-subtle">
                      {formatDateTime(event.occurredAt)}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </Section>
        </div>

        <div className="flex flex-col gap-6">
          <Section title="Status history">
            {statusHistory.length === 0 ? (
              <p className="text-sm text-text-muted">No status changes recorded yet.</p>
            ) : (
              <ol className="flex flex-col gap-3">
                {statusHistory.map((event) => {
                  const from = typeof event.metadata?.from === 'string' ? event.metadata.from : null
                  const to = typeof event.metadata?.to === 'string' ? event.metadata.to : null
                  return (
                    <li key={event.id} className="text-sm">
                      <p className="flex flex-wrap items-center gap-1.5 text-text">
                        {from && <Badge>{from}</Badge>}
                        <span aria-hidden="true" className="text-text-subtle">→</span>
                        {to && <Badge tone="accent">{to}</Badge>}
                      </p>
                      <p className="mt-1 text-xs text-text-subtle">
                        {formatDateTime(event.occurredAt)}
                      </p>
                    </li>
                  )
                })}
              </ol>
            )}
          </Section>

          <Section title="Interviews">
            {data.interviews.length === 0 ? (
              <p className="text-sm text-text-muted">No interviews recorded for this application.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {data.interviews.map((interview) => (
                  <li key={interview.id} className="text-sm">
                    <p className="font-medium text-text">
                      {interview.round} · {interview.type}
                    </p>
                    <p className="text-xs text-text-muted">
                      {formatDateTime(interview.scheduledAt)}
                    </p>
                    {interview.outcome && (
                      <p className="mt-1 text-xs text-text-muted">Outcome: {interview.outcome}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Outreach">
            {data.outreach.length === 0 ? (
              <p className="text-sm text-text-muted">No outreach linked to this application.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {data.outreach.map((item) => (
                  <li key={item.id} className="flex items-start justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-text">{item.type}</p>
                      <p className="text-xs text-text-muted">
                        {item.sentAt ? `Sent ${formatDateOnly(item.sentAt)}` : 'Not sent yet'}
                      </p>
                    </div>
                    <Badge tone={RESPONSE_STATUS_TONES[item.responseStatus]}>
                      {item.responseStatus}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Follow-ups">
            {data.followUps.length === 0 ? (
              <p className="text-sm text-text-muted">No follow-ups linked to this application.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {data.followUps.map((followUp) => (
                  <li key={followUp.id} className="flex items-start justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-text">{followUp.title}</p>
                      <p className="text-xs text-text-muted">Due {formatDateOnly(followUp.dueAt)}</p>
                    </div>
                    <Badge tone={FOLLOW_UP_STATUS_TONES[followUp.status]}>{followUp.status}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>
      </div>

      <ApplicationFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={() => void reload()}
        application={application}
        companies={data.companies}
        resumeVersions={data.resumeVersions}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => {
          if (!deleteBusy) setDeleteOpen(false)
        }}
        onConfirm={() => void handleDeleteConfirm()}
        title={`Delete ${application.position}?`}
        confirmLabel="Delete application"
        danger
        busy={deleteBusy}
        error={deleteError}
      >
        <p>
          This permanently deletes the application at{' '}
          <span className="font-medium text-text">{company?.name ?? 'this company'}</span>. Its
          interviews will be deleted. Related outreach and follow-ups will be kept without the
          application link. Activity history will be kept.
        </p>
      </ConfirmDialog>
    </div>
  )
}
