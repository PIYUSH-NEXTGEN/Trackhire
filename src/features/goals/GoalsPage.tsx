import { useCallback, useEffect, useMemo, useState } from 'react'
import { Pencil, Plus, Target, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import type { Application, Goal, GoalActivityType, Outreach } from '@/types/domain'
import { goalRepository } from '@/db/repositories/goals'
import { applicationRepository } from '@/db/repositories/applications'
import { outreachRepository } from '@/db/repositories/outreach'
import { todayLocalDate } from '@/lib/dates'
import { cn } from '@/lib/cn'
import {
  computeActivityStreak,
  computeGoalProgress,
  countGoalActivity,
  GOAL_ACTIVITY_OPTIONS,
} from '@/services/analytics/goalProgress'
import { GoalFormDialog } from '@/features/goals/GoalFormDialog'

const GOAL_UNITS: Record<GoalActivityType, { singular: string; plural: string }> = {
  application: { singular: 'application', plural: 'applications' },
  cold_email: { singular: 'cold email', plural: 'cold emails' },
  linkedin_dm: { singular: 'LinkedIn DM', plural: 'LinkedIn DMs' },
  outreach: { singular: 'outreach activity', plural: 'outreach activities' },
}

function activityLabel(type: GoalActivityType): string {
  return GOAL_ACTIVITY_OPTIONS.find((option) => option.value === type)?.label ?? type
}

export function GoalsPage() {
  const [goals, setGoals] = useState<Goal[]>([])
  const [applications, setApplications] = useState<Application[]>([])
  const [outreach, setOutreach] = useState<Outreach[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Goal | null>(null)
  const [deleting, setDeleting] = useState<Goal | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      const [goalList, applicationList, outreachList] = await Promise.all([
        goalRepository.list(),
        applicationRepository.list(),
        outreachRepository.list(),
      ])
      setGoals(goalList)
      setApplications(applicationList)
      setOutreach(outreachList)
      setLoadError(null)
    } catch {
      setLoadError('Could not load goals from browser storage. Try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  const today = todayLocalDate()
  const activityData = useMemo(
    () => ({ applications, outreach }),
    [applications, outreach],
  )
  const progress = useMemo(
    () => computeGoalProgress(goals, activityData, today),
    [goals, activityData, today],
  )
  const streak = useMemo(() => computeActivityStreak(activityData, today), [activityData, today])
  const applicationsToday = useMemo(
    () => countGoalActivity('application', activityData, today, today),
    [activityData, today],
  )
  const outreachToday = useMemo(
    () => countGoalActivity('outreach', activityData, today, today),
    [activityData, today],
  )

  async function toggleEnabled(goal: Goal) {
    setActionError(null)
    setBusyId(goal.id)
    try {
      await goalRepository.update(goal.id, { enabled: !goal.enabled })
      await reload()
    } catch {
      setActionError('Could not update the goal. Try again.')
    } finally {
      setBusyId(null)
    }
  }

  async function handleDeleteConfirm() {
    if (!deleting || deleteBusy) return
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      await goalRepository.remove(deleting.id)
      setDeleting(null)
      await reload()
    } catch {
      setDeleteError('Could not delete the goal. It is still in your workspace. Try again.')
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Goals"
        description="Daily and weekly activity targets, progress, and streaks."
        actions={
          <Button
            variant="primary"
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
          >
            <Plus size={16} aria-hidden="true" />
            Add goal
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
          title="Could not load goals"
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
          Loading goals…
        </p>
      ) : (
        <>
          <section
            aria-label="Activity streak"
            className="rounded-lg border border-border bg-surface p-4"
          >
            <div className="grid grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-text-muted">Current streak</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-text">
                  {streak} day{streak === 1 ? '' : 's'}
                </p>
              </div>
              <div>
                <p className="text-xs text-text-muted">Applications today</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-text">
                  {applicationsToday}
                </p>
              </div>
              <div>
                <p className="text-xs text-text-muted">Outreach sent today</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-text">{outreachToday}</p>
              </div>
            </div>
            <p className="mt-3 text-xs text-text-subtle">
              A day counts toward your streak when you submit an application or send outreach. Until
              you log activity today, the streak keeps counting from yesterday.
            </p>
          </section>

          {goals.length === 0 ? (
            <EmptyState
              icon={<Target size={28} aria-hidden="true" />}
              title="No goals yet"
              description="Set a target such as 5 applications per day or 25 per week. Progress is calculated from your records, not stored counters."
              action={
                <Button
                  variant="primary"
                  onClick={() => {
                    setEditing(null)
                    setFormOpen(true)
                  }}
                >
                  <Plus size={16} aria-hidden="true" />
                  Add goal
                </Button>
              }
            />
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {progress.map(({ goal, count, percent, completed }) => {
                const periodWord =
                  goal.period === 'daily'
                    ? 'today'
                    : `this week (from Monday)`
                return (
                  <li key={goal.id} className="rounded-lg border border-border bg-surface p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p
                          className={cn(
                            'text-sm font-medium',
                            goal.enabled ? 'text-text' : 'text-text-muted',
                          )}
                        >
                          {activityLabel(goal.activityType)}
                        </p>
                        <p className="mt-0.5 text-xs text-text-muted">
                          {goal.target} per {goal.period === 'daily' ? 'day' : 'week'}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {!goal.enabled && <Badge>Paused</Badge>}
                        {goal.enabled && completed && <Badge tone="success">Done</Badge>}
                        <Badge tone="accent">{goal.period === 'daily' ? 'Daily' : 'Weekly'}</Badge>
                      </div>
                    </div>

                    <div className="mt-3">
                      <div className="h-2.5 overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className={cn(
                            'h-full rounded-full',
                            completed ? 'bg-success' : 'bg-accent',
                            !goal.enabled && 'opacity-50',
                          )}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-xs text-text-muted">
                        {count} of {goal.target}{' '}
                        {goal.target === 1
                          ? GOAL_UNITS[goal.activityType].singular
                          : GOAL_UNITS[goal.activityType].plural}{' '}
                        {periodWord} · {percent}%
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void toggleEnabled(goal)}
                        disabled={busyId === goal.id}
                      >
                        {goal.enabled ? 'Pause' : 'Resume'}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditing(goal)
                          setFormOpen(true)
                        }}
                        aria-label={`Edit goal: ${activityLabel(goal.activityType)}`}
                        title="Edit"
                      >
                        <Pencil size={14} aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setDeleteError(null)
                          setDeleting(goal)
                        }}
                        aria-label={`Delete goal: ${activityLabel(goal.activityType)}`}
                        title="Delete"
                        className="hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}

      <GoalFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={() => void reload()}
        goal={editing}
        existingGoals={goals}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => {
          if (!deleteBusy) setDeleting(null)
        }}
        onConfirm={() => void handleDeleteConfirm()}
        title="Delete goal?"
        confirmLabel="Delete goal"
        danger
        busy={deleteBusy}
        error={deleteError}
      >
        <p>
          This deletes the goal{' '}
          <span className="font-medium text-text">
            {deleting
              ? `${activityLabel(deleting.activityType)} ${deleting.period === 'daily' ? 'daily' : 'weekly'}`
              : ''}
          </span>
          . Your applications, outreach, and activity history stay.
        </p>
      </ConfirmDialog>
    </div>
  )
}
