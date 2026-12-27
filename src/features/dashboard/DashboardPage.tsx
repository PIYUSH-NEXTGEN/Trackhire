import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Briefcase, CalendarClock, Plus, Sparkles } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import type { Application, Company, FollowUp, ResumeVersion } from '@/types/domain'
import { applicationRepository, UNTITLED_ROLE } from '@/db/repositories/applications'
import { companyRepository } from '@/db/repositories/companies'
import { followUpRepository } from '@/db/repositories/followUps'
import { resumeVersionRepository } from '@/db/repositories/resumeVersions'
import { todayLocalDate } from '@/lib/dates'
import { formatDateOnly } from '@/lib/format'
import {
  loadSearchCounts,
  SEARCH_COUNTS_STORAGE_KEY,
  type SearchCounts,
} from '@/features/landing/searchCounts'
import { ApplicationFormDialog } from '@/features/applications/ApplicationFormDialog'
import { FollowUpFormDialog } from '@/features/followUps/FollowUpFormDialog'
import { STATUS_TONES } from '@/features/applications/statusMeta'

interface DashboardData {
  applications: Application[]
  companies: Company[]
  followUps: FollowUp[]
  resumeVersions: ResumeVersion[]
}

function StatTile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-3">
      <p className="text-xs text-text-muted">{label}</p>
      <p className="mt-1 text-xl font-semibold tracking-tight text-text">{value}</p>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      <h2 className="text-sm font-semibold text-text">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  )
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [counts, setCounts] = useState<SearchCounts>(() => loadSearchCounts())

  const [applicationFormOpen, setApplicationFormOpen] = useState(false)
  const [followUpFormOpen, setFollowUpFormOpen] = useState(false)

  const reload = useCallback(async () => {
    try {
      const [applications, companies, followUps, resumeVersions] = await Promise.all([
        applicationRepository.list(),
        companyRepository.list(),
        followUpRepository.list(),
        resumeVersionRepository.list(),
      ])
      setData({
        applications,
        companies,
        followUps,
        resumeVersions,
      })
      setLoadError(null)
    } catch {
      setLoadError('Could not load your workspace from browser storage. Try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === SEARCH_COUNTS_STORAGE_KEY) {
        setCounts(loadSearchCounts())
      }
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  const today = todayLocalDate()

  const pendingFollowUps = useMemo(
    () => (data ? data.followUps.filter((followUp) => followUp.status === 'pending') : []),
    [data],
  )

  const companyById = useMemo(
    () => new Map((data?.companies ?? []).map((company) => [company.id, company])),
    [data],
  )

  const applications = useMemo(
    () =>
      data
        ? [...data.applications].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        : [],
    [data],
  )

  const hasAnyData = Boolean(
    data &&
      (data.applications.length > 0 ||
        data.followUps.length > 0 ||
        Object.values(counts).some((value) => value > 0)),
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Dashboard"
        description="Your job search totals and upcoming tasks at a glance."
      />

      <div className="flex flex-wrap items-center gap-2" aria-label="Quick actions">
        <Button variant="primary" onClick={() => setApplicationFormOpen(true)}>
          <Plus size={16} aria-hidden="true" />
          Add application
        </Button>
        <Button onClick={() => setFollowUpFormOpen(true)}>
          <CalendarClock size={15} aria-hidden="true" />
          Schedule follow-up
        </Button>
      </div>

      {loadError ? (
        <EmptyState
          title="Could not load the dashboard"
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
      ) : loading || !data ? (
        <p role="status" className="py-10 text-center text-sm text-text-muted">
          Loading dashboard…
        </p>
      ) : !hasAnyData ? (
        <EmptyState
          icon={<Sparkles size={28} aria-hidden="true" />}
          title="Your job search starts here"
          description="Add your first application, or update your counts on the Home page."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="primary" onClick={() => setApplicationFormOpen(true)}>
                <Briefcase size={15} aria-hidden="true" />
                Add application
              </Button>
            </div>
          }
        />
      ) : (
        <>
          <section
            aria-label="Statistics"
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
          >
            <StatTile label="Jobs applied" value={counts.applied} />
            <StatTile label="Cold DMs & emails" value={counts.outreach} />
            <StatTile label="People replied" value={counts.replied} />
            <StatTile label="Interviews" value={counts.interviews} />
            <StatTile label="Rejected" value={counts.rejected} />
            <StatTile label="Offers" value={counts.offers} />
            <StatTile label="Pending follow-ups" value={pendingFollowUps.length} />
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Section title="Upcoming tasks">
              <h3 className="text-xs font-medium text-text-subtle">Follow-ups</h3>
              {pendingFollowUps.length === 0 ? (
                <p className="mt-1.5 text-sm text-text-muted">No pending follow-ups.</p>
              ) : (
                <ul className="mt-1.5 flex flex-col gap-2.5">
                  {pendingFollowUps.slice(0, 6).map((followUp) => {
                    const overdue = followUp.dueAt < today
                    const dueToday = followUp.dueAt === today
                    return (
                      <li key={followUp.id} className="flex items-start justify-between gap-2 text-sm">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-text">{followUp.title}</p>
                          <p className="text-xs text-text-muted">
                            Due {formatDateOnly(followUp.dueAt)}
                          </p>
                        </div>
                        {overdue ? (
                          <Badge tone="danger">Overdue</Badge>
                        ) : dueToday ? (
                          <Badge tone="warning">Today</Badge>
                        ) : (
                          <Badge>Upcoming</Badge>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </Section>

            <Section title="Applications">
              {applications.length === 0 ? (
                <p className="text-sm text-text-muted">No applications yet.</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {applications.map((application) => {
                    const company = companyById.get(application.companyId)
                    const companyName = company?.name ?? 'Unknown company'
                    const hasPosition =
                      application.position.trim() !== '' &&
                      application.position.trim() !== UNTITLED_ROLE
                    return (
                      <li key={application.id}>
                        <Link
                          to={`/applications/${application.id}`}
                          className="flex items-start justify-between gap-3 rounded-md border border-transparent px-2 py-2 text-sm transition-colors hover:border-border hover:bg-surface-hover"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-text">
                              {hasPosition ? application.position : companyName}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-text-muted">
                              {hasPosition ? `${companyName} · ` : ''}
                              Applied {formatDateOnly(application.applicationDate)}
                            </p>
                          </div>
                          <Badge tone={STATUS_TONES[application.status]}>{application.status}</Badge>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Section>
          </div>
        </>
      )}

      <ApplicationFormDialog
        open={applicationFormOpen}
        onClose={() => setApplicationFormOpen(false)}
        onSaved={() => void reload()}
        companies={data?.companies ?? []}
        resumeVersions={data?.resumeVersions ?? []}
        onCompanyCreated={() => void reload()}
      />
      <FollowUpFormDialog
        open={followUpFormOpen}
        onClose={() => setFollowUpFormOpen(false)}
        onSaved={() => void reload()}
        applications={data?.applications ?? []}
        companies={data?.companies ?? []}
      />
    </div>
  )
}
