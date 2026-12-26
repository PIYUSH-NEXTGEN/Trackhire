import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Briefcase, CalendarClock, Plus, Send, Sparkles, UserPlus } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { ActivityHeatmap } from '@/components/charts/ActivityHeatmap'
import { ApplicationFunnel } from '@/components/charts/ApplicationFunnel'
import type {
  ActivityEvent,
  Application,
  Company,
  Contact,
  FollowUp,
  Interview,
  Outreach,
  ResumeVersion,
} from '@/types/domain'
import { applicationRepository } from '@/db/repositories/applications'
import { outreachRepository } from '@/db/repositories/outreach'
import { companyRepository } from '@/db/repositories/companies'
import { contactRepository } from '@/db/repositories/contacts'
import { interviewRepository } from '@/db/repositories/interviews'
import { followUpRepository } from '@/db/repositories/followUps'
import { resumeVersionRepository } from '@/db/repositories/resumeVersions'
import { activityEventRepository } from '@/db/repositories/activityEvents'
import { todayLocalDate } from '@/lib/dates'
import { formatDateOnly, formatDateTime } from '@/lib/format'
import {
  computeApplicationFunnel,
  computeDashboardStats,
} from '@/services/analytics/dashboardMetrics'
import {
  buildHeatmap,
  collectHeatmapDates,
  HEATMAP_CATEGORIES,
  type HeatmapCategory,
} from '@/services/analytics/activityHeatmap'
import { ApplicationFormDialog } from '@/features/applications/ApplicationFormDialog'
import { OutreachFormDialog } from '@/features/outreach/OutreachFormDialog'
import { ContactFormDialog } from '@/features/contacts/ContactFormDialog'
import { ContactsPanel } from '@/features/contacts/ContactsPanel'
import { InterviewsPanel } from '@/features/interviews/InterviewsPanel'
import { FollowUpFormDialog } from '@/features/followUps/FollowUpFormDialog'

type DashboardTab = 'overview' | 'interviews' | 'contacts'

const DASHBOARD_TABS: { value: DashboardTab; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'interviews', label: 'Interviews' },
  { value: 'contacts', label: 'Contacts' },
]

interface DashboardData {
  applications: Application[]
  outreach: Outreach[]
  companies: Company[]
  contacts: Contact[]
  interviews: Interview[]
  followUps: FollowUp[]
  resumeVersions: ResumeVersion[]
  recentEvents: ActivityEvent[]
  statusEvents: ActivityEvent[]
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
  const [heatmapCategory, setHeatmapCategory] = useState<HeatmapCategory>('applications')
  const [refreshKey, setRefreshKey] = useState(0)
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const [tab, setTab] = useState<DashboardTab>(() =>
    tabParam === 'interviews' || tabParam === 'contacts' ? tabParam : 'overview',
  )

  const [applicationFormOpen, setApplicationFormOpen] = useState(false)
  const [outreachFormOpen, setOutreachFormOpen] = useState(false)
  const [contactFormOpen, setContactFormOpen] = useState(false)
  const [followUpFormOpen, setFollowUpFormOpen] = useState(false)

  const reload = useCallback(async () => {
    try {
      const [
        applications,
        outreach,
        companies,
        contacts,
        interviews,
        followUps,
        resumeVersions,
        recentEvents,
        statusEvents,
      ] = await Promise.all([
        applicationRepository.list(),
        outreachRepository.list(),
        companyRepository.list(),
        contactRepository.list(),
        interviewRepository.list(),
        followUpRepository.list(),
        resumeVersionRepository.list(),
        activityEventRepository.listRecent(8),
        activityEventRepository.listByEventType('application.status_changed'),
      ])
      setData({
        applications,
        outreach,
        companies,
        contacts,
        interviews,
        followUps,
        resumeVersions,
        recentEvents,
        statusEvents,
      })
      setLoadError(null)
      setRefreshKey((key) => key + 1)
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
    if (tabParam === 'overview' || tabParam === 'interviews' || tabParam === 'contacts') {
      setTab(tabParam)
    } else if (tabParam === null) {
      setTab('overview')
    }
  }, [tabParam])

  useEffect(() => {
    if (loading || searchParams.get('new') !== 'outreach') return
    setOutreachFormOpen(true)
    const next = new URLSearchParams(searchParams)
    next.delete('new')
    setSearchParams(next, { replace: true })
  }, [loading, searchParams, setSearchParams])

  function selectTab(next: DashboardTab) {
    setTab(next)
    const nextParams = new URLSearchParams(searchParams)
    if (next === 'overview') nextParams.delete('tab')
    else nextParams.set('tab', next)
    setSearchParams(nextParams, { replace: true })
  }

  const today = todayLocalDate()
  const now = new Date().toISOString()

  const stats = useMemo(
    () =>
      data
        ? computeDashboardStats({
            applications: data.applications,
            outreach: data.outreach,
            interviews: data.interviews,
            followUps: data.followUps,
          })
        : null,
    [data],
  )

  const funnel = useMemo(
    () => (data ? computeApplicationFunnel(data.applications, data.interviews, data.statusEvents) : []),
    [data],
  )

  const heatmap = useMemo(() => {
    if (!data) return null
    const dates = collectHeatmapDates(
      heatmapCategory,
      { applications: data.applications, outreach: data.outreach, interviews: data.interviews },
      today,
    )
    return buildHeatmap(dates, today)
  }, [data, heatmapCategory, today])

  const applicationById = useMemo(
    () => new Map((data?.applications ?? []).map((application) => [application.id, application])),
    [data],
  )
  const companyName = useCallback(
    (companyId: string) =>
      data?.companies.find((company) => company.id === companyId)?.name ?? 'Unknown company',
    [data],
  )

  const pendingFollowUps = useMemo(
    () => (data ? data.followUps.filter((followUp) => followUp.status === 'pending') : []),
    [data],
  )
  const upcomingInterviews = useMemo(
    () =>
      data
        ? data.interviews
            .filter((interview) => interview.scheduledAt >= now)
            .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
            .slice(0, 5)
        : [],
    [data, now],
  )

  const hasAnyData = Boolean(
    data &&
      (data.applications.length > 0 ||
        data.outreach.length > 0 ||
        data.interviews.length > 0 ||
        data.followUps.length > 0),
  )

  const heatmapUnit =
    HEATMAP_CATEGORIES.find((item) => item.value === heatmapCategory)?.unit ?? 'activity'

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Dashboard"
        description="Your job search at a glance: overview, interviews, and contacts."
        actions={
          <Link
            to="/applications"
            className="inline-flex h-9 items-center justify-center rounded-md border border-border bg-surface px-3.5 text-sm font-medium text-text transition-colors hover:bg-surface-hover"
          >
            View applications
          </Link>
        }
      />

      <div
        role="tablist"
        aria-label="Dashboard sections"
        className="flex w-fit rounded-md border border-border bg-surface p-0.5"
      >
        {DASHBOARD_TABS.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            id={`dashboard-tab-${item.value}`}
            aria-selected={tab === item.value}
            aria-controls={`dashboard-panel-${item.value}`}
            onClick={() => selectTab(item.value)}
            className={
              tab === item.value
                ? 'inline-flex h-8 items-center gap-1.5 rounded bg-accent-soft px-3 text-xs font-medium text-accent'
                : 'inline-flex h-8 items-center gap-1.5 rounded px-3 text-xs font-medium text-text-muted hover:text-text'
            }
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'overview' ? (
        <div
          role="tabpanel"
          id="dashboard-panel-overview"
          aria-labelledby="dashboard-tab-overview"
          className="flex flex-col gap-6"
        >
      <div className="flex flex-wrap items-center gap-2" aria-label="Quick actions">
        <Button variant="primary" onClick={() => setApplicationFormOpen(true)}>
          <Plus size={16} aria-hidden="true" />
          Add application
        </Button>
        <Button onClick={() => setOutreachFormOpen(true)}>
          <Send size={15} aria-hidden="true" />
          Add outreach
        </Button>
        <Button onClick={() => setContactFormOpen(true)}>
          <UserPlus size={15} aria-hidden="true" />
          Add contact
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
      ) : loading || !data || !stats || !heatmap ? (
        <p role="status" className="py-10 text-center text-sm text-text-muted">
          Loading dashboard…
        </p>
      ) : !hasAnyData ? (
        <EmptyState
          icon={<Sparkles size={28} aria-hidden="true" />}
          title="Your job search starts here"
          description="Add your first application or outreach record. TrackHire turns your records into statistics, a funnel, and an activity heatmap."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="primary" onClick={() => setApplicationFormOpen(true)}>
                <Briefcase size={15} aria-hidden="true" />
                Add application
              </Button>
              <Button onClick={() => setOutreachFormOpen(true)}>
                <Send size={15} aria-hidden="true" />
                Add outreach
              </Button>
            </div>
          }
        />
      ) : (
        <>
          <section aria-label="Statistics" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <StatTile label="Total applications" value={stats.totalApplications} />
            <StatTile label="Active applications" value={stats.activeApplications} />
            <StatTile label="Cold emails" value={stats.totalColdEmails} />
            <StatTile label="Cold DMs" value={stats.totalColdDMs} />
            <StatTile label="Total outreach" value={stats.totalOutreach} />
            <StatTile label="Responses" value={stats.responsesReceived} />
            <StatTile label="Interviews" value={stats.totalInterviews} />
            <StatTile label="Offers" value={stats.offers} />
            <StatTile label="Rejections" value={stats.rejections} />
            <StatTile label="Pending follow-ups" value={stats.pendingFollowUps} />
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="flex flex-col gap-6 lg:col-span-2">
              <Section title="Activity">
                <ActivityHeatmap
                  heatmap={heatmap}
                  category={heatmapCategory}
                  onCategoryChange={setHeatmapCategory}
                  unit={heatmapUnit}
                />
              </Section>

              <Section title="Application funnel">
                <ApplicationFunnel stages={funnel} totalApplications={stats.totalApplications} />
              </Section>
            </div>

            <div className="flex flex-col gap-6">
              <Section title="Upcoming tasks">
                <div className="flex flex-col gap-4">
                  <div>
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
                  </div>

                  <div>
                    <h3 className="text-xs font-medium text-text-subtle">Upcoming interviews</h3>
                    {upcomingInterviews.length === 0 ? (
                      <p className="mt-1.5 text-sm text-text-muted">No upcoming interviews.</p>
                    ) : (
                      <ul className="mt-1.5 flex flex-col gap-2.5">
                        {upcomingInterviews.map((interview) => {
                          const application = applicationById.get(interview.applicationId)
                          return (
                            <li key={interview.id} className="text-sm">
                              <p className="font-medium text-text">
                                {interview.round} · {interview.type}
                              </p>
                              <p className="truncate text-xs text-text-muted">
                                {application
                                  ? `${application.position} — ${companyName(application.companyId)}`
                                  : 'Application'}
                              </p>
                              <p className="text-xs text-text-subtle">
                                {formatDateTime(interview.scheduledAt)}
                              </p>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
                </div>
              </Section>

              <Section title="Recent activity">
                {data.recentEvents.length === 0 ? (
                  <p className="text-sm text-text-muted">No activity recorded yet.</p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {data.recentEvents.map((event) => (
                      <li key={event.id} className="text-sm">
                        <p className="text-text">{event.description}</p>
                        <p className="mt-0.5 text-xs text-text-subtle">
                          {formatDateTime(event.occurredAt)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
            </div>
          </div>
        </>
      )}
        </div>
      ) : tab === 'interviews' ? (
        <div
          role="tabpanel"
          id="dashboard-panel-interviews"
          aria-labelledby="dashboard-tab-interviews"
          className="flex flex-col gap-4"
        >
          <InterviewsPanel refreshKey={refreshKey} onChanged={() => void reload()} />
        </div>
      ) : (
        <div
          role="tabpanel"
          id="dashboard-panel-contacts"
          aria-labelledby="dashboard-tab-contacts"
          className="flex flex-col gap-4"
        >
          <ContactsPanel refreshKey={refreshKey} onChanged={() => void reload()} />
        </div>
      )}

      <ApplicationFormDialog
        open={applicationFormOpen}
        onClose={() => setApplicationFormOpen(false)}
        onSaved={() => void reload()}
        companies={data?.companies ?? []}
        resumeVersions={data?.resumeVersions ?? []}
        onCompanyCreated={() => void reload()}
      />
      <OutreachFormDialog
        open={outreachFormOpen}
        onClose={() => setOutreachFormOpen(false)}
        onSaved={() => void reload()}
        companies={data?.companies ?? []}
        contacts={data?.contacts ?? []}
        applications={data?.applications ?? []}
        onCompanyCreated={() => void reload()}
      />
      <ContactFormDialog
        open={contactFormOpen}
        onClose={() => setContactFormOpen(false)}
        onSaved={() => void reload()}
        companies={data?.companies ?? []}
      />
      <FollowUpFormDialog
        open={followUpFormOpen}
        onClose={() => setFollowUpFormOpen(false)}
        onSaved={() => void reload()}
        applications={data?.applications ?? []}
        outreach={data?.outreach ?? []}
        companies={data?.companies ?? []}
      />
    </div>
  )
}
