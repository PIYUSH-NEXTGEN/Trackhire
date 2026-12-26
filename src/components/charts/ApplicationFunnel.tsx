import type { FunnelStage } from '@/services/analytics/dashboardMetrics'

export interface ApplicationFunnelProps {
  stages: FunnelStage[]
  totalApplications: number
}

export function ApplicationFunnel({ stages, totalApplications }: ApplicationFunnelProps) {
  const maxCount = Math.max(1, ...stages.map((stage) => stage.count))

  return (
    <div className="flex flex-col gap-2.5">
      <ul className="flex flex-col gap-2.5">
        {stages.map((stage) => {
          const width = stage.count === 0 ? 0 : Math.max(3, (stage.count / maxCount) * 100)
          const share =
            totalApplications > 0 ? Math.round((stage.count / totalApplications) * 100) : null
          return (
            <li key={stage.key} className="flex items-center gap-3">
              <span className="w-20 shrink-0 text-xs text-text-muted">{stage.label}</span>
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${width}%`,
                    backgroundColor: stage.key === 'rejected' ? 'var(--m-danger)' : 'var(--m-accent)',
                  }}
                />
              </div>
              <span className="w-20 shrink-0 text-right text-xs text-text">
                <span className="font-medium">{stage.count}</span>
                {share !== null && <span className="text-text-subtle"> · {share}%</span>}
              </span>
            </li>
          )
        })}
      </ul>
      <p className="text-[11px] text-text-subtle">
        Shares are of all {totalApplications} application{totalApplications === 1 ? '' : 's'}. An
        application counts for a stage if it reached it now or earlier.
      </p>
    </div>
  )
}
