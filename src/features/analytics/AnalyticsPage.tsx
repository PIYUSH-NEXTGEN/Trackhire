import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { BarChart3, Info, Lightbulb, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field } from '@/components/ui/Field'
import { Input, Select } from '@/components/ui/Input'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { VerticalBarChart } from '@/components/charts/VerticalBarChart'
import { HorizontalBarList } from '@/components/charts/HorizontalBarList'
import { ResponseRateChart } from '@/components/charts/ResponseRateChart'
import type {
  ActivityEvent,
  Application,
  Company,
  FollowUp,
  Interview,
  Outreach,
  ResumeVersion,
} from '@/types/domain'
import { applicationRepository } from '@/db/repositories/applications'
import { outreachRepository } from '@/db/repositories/outreach'
import { interviewRepository } from '@/db/repositories/interviews'
import { companyRepository } from '@/db/repositories/companies'
import { resumeVersionRepository } from '@/db/repositories/resumeVersions'
import { activityEventRepository } from '@/db/repositories/activityEvents'
import { followUpRepository } from '@/db/repositories/followUps'
import { todayLocalDate } from '@/lib/dates'
import { cn } from '@/lib/cn'
import {
  ANALYTICS_RANGES,
  MIN_CHANNEL_SAMPLE,
  SMALL_SAMPLE_THRESHOLD,
  computeAnalytics,
  type AnalyticsRangeKey,
  type InsightTone,
  type RateMetric,
  type ResumePerformanceRow,
} from '@/services/analytics/analytics'
import { formatRate } from '@/services/analytics/outreachMetrics'

interface AnalyticsData {
  applications: Application[]
  outreach: Outreach[]
  interviews: Interview[]
  companies: Company[]
  resumeVersions: ResumeVersion[]
  statusEvents: ActivityEvent[]
  followUps: FollowUp[]
}

const TONE_DOT: Record<InsightTone, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  neutral: 'bg-text-subtle',
  accent: 'bg-accent',
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="min-w-0 rounded-lg border border-border bg-surface p-4">
      <h2 className="text-sm font-semibold text-text">{title}</h2>
      <div className="mt-3 min-w-0">{children}</div>
    </section>
  )
}

function RateCard({
  label,
  metric,
  unitSingular,
  unitPlural,
}: {
  label: string
  metric: RateMetric
  unitSingular: string
  unitPlural: string
}) {
  const unit = metric.denominator === 1 ? unitSingular : unitPlural
  return (
    <div className="rounded-lg border border-border bg-surface px-4 py-3.5">
      <div className="flex min-h-5 items-start justify-between gap-2">
        <p className="text-xs text-text-muted">{label}</p>
        {metric.smallSample && <Badge tone="warning">Small sample</Badge>}
      </div>
      <p className="mt-1.5 text-2xl font-semibold tracking-tight text-text">
        {formatRate(metric.rate)}
      </p>
      <p className="mt-1 text-xs text-text-subtle">
        {metric.numerator} of {metric.denominator} {unit}
      </p>
    </div>
  )
}

export function AnalyticsPage() {
  const navigate = useNavigate()
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [range, setRange] = useState<AnalyticsRangeKey>('12m')

  const [newResumeName, setNewResumeName] = useState('')
  const [resumeError, setResumeError] = useState<string | null>(null)
  const [resumeSaving, setResumeSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<ResumePerformanceRow | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      const [applications, outreach, interviews, companies, resumeVersions, statusEvents, followUps] =
        await Promise.all([
          applicationRepository.list(),
          outreachRepository.list(),
          interviewRepository.list(),
          companyRepository.list(),
          resumeVersionRepository.list(),
          activityEventRepository.listByEventType('application.status_changed'),
          followUpRepository.list(),
        ])
      setData({ applications, outreach, interviews, companies, resumeVersions, statusEvents, followUps })
      setLoadError(null)
    } catch {
      setLoadError('Could not load your records from browser storage. Try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  const today = todayLocalDate()

  const report = useMemo(
    () =>
      data
        ? computeAnalytics({
            applications: data.applications,
            outreach: data.outreach,
            interviews: data.interviews,
            companies: data.companies,
            resumeVersions: data.resumeVersions,
            statusEvents: data.statusEvents,
            followUps: data.followUps,
            today,
            range,
          })
        : null,
    [data, today, range],
  )

  const hasAnyData = Boolean(
    data &&
      (data.applications.length > 0 ||
        data.outreach.length > 0 ||
        data.interviews.length > 0),
  )

  const rangeEmpty = Boolean(
    report && report.totals.applications === 0 && report.totals.sentOutreach === 0,
  )

  async function handleAddResume(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (resumeSaving) return
    const name = newResumeName.trim()
    if (!name) {
      setResumeError('Enter a resume version name.')
      return
    }
    const duplicate = (data?.resumeVersions ?? []).some(
      (version) => version.name.toLowerCase() === name.toLowerCase(),
    )
    if (duplicate) {
      setResumeError('A resume version with this name already exists.')
      return
    }
    setResumeError(null)
    setResumeSaving(true)
    try {
      await resumeVersionRepository.create({ name })
      setNewResumeName('')
      await reload()
    } catch {
      setResumeError('Could not save the resume version. Try again.')
    } finally {
      setResumeSaving(false)
    }
  }

  async function handleDeleteResume() {
    if (!pendingDelete || deleteBusy) return
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      await resumeVersionRepository.remove(pendingDelete.key)
      setPendingDelete(null)
      await reload()
    } catch {
      setDeleteError('Could not delete the resume version. Try again.')
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Analytics"
        description="Trends, conversion rates, and what is working in your job search."
        actions={
          <div className="flex items-center gap-2">
            <label htmlFor="analytics-range" className="shrink-0 text-xs font-medium text-text-muted">
              Date range
            </label>
            <Select
              id="analytics-range"
              value={range}
              onChange={(event) => setRange(event.target.value as AnalyticsRangeKey)}
              className="w-40"
            >
              {ANALYTICS_RANGES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
        }
      />

      {loadError ? (
        <EmptyState
          title="Could not load analytics"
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
      ) : loading || !data || !report ? (
        <p role="status" className="py-10 text-center text-sm text-text-muted">
          Loading analytics…
        </p>
      ) : !hasAnyData ? (
        <EmptyState
          icon={<BarChart3 size={28} aria-hidden="true" />}
          title="No analytics yet"
          description="Add applications and outreach records. Mirai turns them into trends, conversion rates, and insights."
          action={
            <Button variant="primary" onClick={() => navigate('/applications')}>
              Go to applications
            </Button>
          }
        />
      ) : (
        <>
          <section aria-label="Conversion metrics" className="flex flex-col gap-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <RateCard
                label="Response rate"
                metric={report.conversion.response}
                unitSingular="sent message"
                unitPlural="sent messages"
              />
              <RateCard
                label="Interview rate"
                metric={report.conversion.interview}
                unitSingular="application"
                unitPlural="applications"
              />
              <RateCard
                label="Offer rate"
                metric={report.conversion.offer}
                unitSingular="application"
                unitPlural="applications"
              />
            </div>
            <p className="flex items-start gap-1.5 text-[11px] text-text-subtle">
              <Info size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>
                Rates use records dated in the selected range. Response rate = replies ÷ sent
                outreach. Interview rate = applications with at least one interview ÷ applications.
                Offer rate = applications that reached Offer Received ÷ applications. A badge marks
                a denominator below {SMALL_SAMPLE_THRESHOLD}; treat those rates with caution.
              </span>
            </p>
          </section>

          {rangeEmpty ? (
            <EmptyState
              title="No records in this range"
              description="No applications or sent outreach records fall in the selected date range."
              action={
                range !== 'all' ? (
                  <Button variant="primary" onClick={() => setRange('all')}>
                    Show all time
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <Section title="Insights">
                {report.insights.length === 0 ? (
                  <p className="text-sm text-text-muted">
                    No insights yet. Add more records to see patterns in your job search.
                  </p>
                ) : (
                  <ul aria-label="Insights list" className="flex flex-col gap-2.5">
                    {report.insights.map((insight) => (
                      <li key={insight.key} className="flex items-start gap-2.5 text-sm">
                        <span
                          className={cn(
                            'mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full',
                            TONE_DOT[insight.tone],
                          )}
                          aria-hidden="true"
                        />
                        <span className="text-text">{insight.text}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 flex items-start gap-1.5 text-[11px] text-text-subtle">
                  <Lightbulb size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>
                    Insights use simple rules on the selected range. They show patterns, not causes.
                    Overdue follow-ups count all pending follow-ups.
                  </span>
                </p>
              </Section>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 [&>*]:min-w-0">
                <Section title="Applications over time">
                  {report.applicationSeries.length === 0 ? (
                    <p className="text-sm text-text-muted">No applications in this range.</p>
                  ) : (
                    <>
                      <VerticalBarChart
                        points={report.applicationSeries.map((point) => ({
                          key: point.key,
                          label: point.label,
                          title: point.title,
                          value: point.count,
                        }))}
                        unit="application"
                        ariaLabel="Applications over time"
                      />
                      <p className="mt-2 text-[11px] text-text-subtle">
                        Dated by application date. Weekly buckets for ranges up to 3 months, monthly
                        buckets otherwise.
                      </p>
                    </>
                  )}
                </Section>

                <Section title="Response rate over time">
                  {report.outreachSeries.every((point) => point.sent === 0) ? (
                    <p className="text-sm text-text-muted">No sent outreach in this range.</p>
                  ) : (
                    <>
                      <ResponseRateChart points={report.outreachSeries} />
                      <p className="mt-2 text-[11px] text-text-subtle">
                        Dated by sent date. Periods with no sent messages are hidden. Each row shows
                        the rate, then replies of sent messages.
                      </p>
                    </>
                  )}
                </Section>

                <Section title="Applications by source">
                  <HorizontalBarList
                    items={report.bySource}
                    ariaLabel="Applications by source"
                    emptyMessage="No applications in this range."
                  />
                </Section>

                <Section title="Outreach by channel">
                  {report.channels.length === 0 ? (
                    <p className="text-sm text-text-muted">No sent outreach in this range.</p>
                  ) : (
                    <>
                      <table className="w-full border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-border text-xs text-text-subtle">
                            <th scope="col" className="py-2 pr-1.5 font-medium">
                              Channel
                            </th>
                            <th scope="col" className="px-1.5 py-2 text-right font-medium">
                              Sent
                            </th>
                            <th scope="col" className="px-1.5 py-2 text-right font-medium">
                              Replies
                            </th>
                            <th scope="col" className="py-2 pl-1.5 text-right font-medium">
                              Reply rate
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {report.channels.map((channel) => (
                            <tr key={channel.channel} className="border-b border-border last:border-b-0">
                              <td className="py-2 pr-1.5">
                                <span className="inline-flex flex-wrap items-center gap-1.5">
                                  <span className="text-text">{channel.channel}</span>
                                  {report.bestChannel?.channel === channel.channel && (
                                    <Badge tone="success">Best</Badge>
                                  )}
                                </span>
                              </td>
                              <td className="px-1.5 py-2 text-right tabular-nums text-text">
                                {channel.sent}
                              </td>
                              <td className="px-1.5 py-2 text-right tabular-nums text-text">
                                {channel.replies}
                              </td>
                              <td className="py-2 pl-1.5 text-right tabular-nums text-text">
                                {formatRate(channel.responseRate)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <p className="mt-2 text-[11px] text-text-subtle">
                        {report.bestChannel
                          ? `Best channel: ${report.bestChannel.channel}. A channel needs at least ${MIN_CHANNEL_SAMPLE} sent messages and one reply to qualify.`
                          : `No channel has at least ${MIN_CHANNEL_SAMPLE} sent messages and one reply yet, so no best channel is shown.`}
                      </p>
                    </>
                  )}
                </Section>

                <Section title="Applications by status">
                  <HorizontalBarList
                    items={report.byStatus}
                    ariaLabel="Applications by status"
                    emptyMessage="No applications in this range."
                    labelWidthClass="w-36"
                  />
                </Section>

                <Section title="Applications by employment type">
                  <HorizontalBarList
                    items={report.byEmploymentType}
                    ariaLabel="Applications by employment type"
                    emptyMessage="No applications in this range."
                  />
                </Section>

                <Section title="Applications by company">
                  <HorizontalBarList
                    items={report.byCompany}
                    ariaLabel="Applications by company"
                    emptyMessage="No applications in this range."
                  />
                </Section>

                <Section title="Resume performance">
                  {report.resumeRows.length === 0 ? (
                    <p className="text-sm text-text-muted">
                      No applications in this range. Add a resume version below and link it to
                      applications to compare outcomes.
                    </p>
                  ) : (
                    <>
                      <ul aria-label="Resume performance" className="flex flex-col gap-2.5">
                        {report.resumeRows.map((row) => (
                          <li key={row.key} className="rounded-md border border-border px-3 py-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                <span className="min-w-0 break-words text-sm font-medium text-text">
                                  {row.name}
                                </span>
                                {row.smallSample && <Badge tone="warning">Small sample</Badge>}
                              </div>
                              {row.key !== 'unassigned' && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  aria-label={`Delete resume version: ${row.name}`}
                                  onClick={() => {
                                    setDeleteError(null)
                                    setPendingDelete(row)
                                  }}
                                  className="-mr-1.5 -mt-1 px-2 text-text-muted hover:text-danger"
                                >
                                  <Trash2 size={14} aria-hidden="true" />
                                </Button>
                              )}
                            </div>
                            <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-4">
                              {[
                                { label: 'Applications', value: String(row.applications) },
                                { label: 'Interviews', value: String(row.interviews) },
                                { label: 'Offers', value: String(row.offers) },
                                {
                                  label: 'Interview rate',
                                  value: formatRate(row.interviewRate),
                                },
                              ].map((item) => (
                                <div key={item.label}>
                                  <dt className="text-[11px] text-text-subtle">{item.label}</dt>
                                  <dd className="text-sm font-medium tabular-nums text-text">
                                    {item.value}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          </li>
                        ))}
                      </ul>
                      <p className="mt-2 text-[11px] text-text-subtle">
                        These comparisons are observational. They do not prove that a resume caused
                        an outcome. Offer counts include applications that reached Offer Received.
                        Small sample means fewer than {SMALL_SAMPLE_THRESHOLD} applications.
                      </p>
                    </>
                  )}

                  <form
                    onSubmit={(event) => void handleAddResume(event)}
                    className="mt-4 flex flex-col gap-1.5 border-t border-border pt-4"
                  >
                    <Field
                      label="Add resume version"
                      htmlFor="new-resume-name"
                      error={resumeError ?? undefined}
                    >
                      <div className="flex flex-wrap items-start gap-2">
                        <Input
                          id="new-resume-name"
                          value={newResumeName}
                          onChange={(event) => setNewResumeName(event.target.value)}
                          placeholder="e.g. Backend resume"
                          maxLength={80}
                          disabled={resumeSaving}
                          className="min-w-40 flex-1"
                        />
                        <Button type="submit" disabled={resumeSaving}>
                          {resumeSaving ? 'Adding…' : 'Add resume'}
                        </Button>
                      </div>
                    </Field>
                    <p className="text-[11px] text-text-subtle">
                      Link a resume version to an application on the application form.
                    </p>
                  </form>
                </Section>
              </div>
            </>
          )}
        </>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        onClose={() => {
          if (!deleteBusy) setPendingDelete(null)
        }}
        onConfirm={() => void handleDeleteResume()}
        title="Delete resume version"
        confirmLabel="Delete resume version"
        danger
        busy={deleteBusy}
        error={deleteError}
      >
        <p>
          Applications that use &ldquo;{pendingDelete?.name}&rdquo; stay in your records. They will
          no longer have a resume version linked.
        </p>
        <p>This cannot be undone.</p>
      </ConfirmDialog>
    </div>
  )
}
