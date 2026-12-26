import type { OutreachSeriesPoint } from '@/services/analytics/analytics'
import { formatRate } from '@/services/analytics/outreachMetrics'

export interface ResponseRateChartProps {
  points: OutreachSeriesPoint[]
}

/**
 * Response rate per period. Periods with no sent messages are omitted.
 * Each row is plain list text, so the values are accessible without the bars.
 */
export function ResponseRateChart({ points }: ResponseRateChartProps) {
  const active = points.filter((point) => point.sent > 0)

  return (
    <ul aria-label="Response rate over time" className="flex flex-col gap-2.5">
      {active.map((point) => (
        <li key={point.key} title={point.title} className="flex items-center gap-3">
          <span className="w-20 shrink-0 truncate text-xs text-text-muted">{point.label}</span>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${point.rate ?? 0}%` }}
            />
          </div>
          <span className="w-24 shrink-0 text-right text-xs text-text">
            <span className="font-medium">{formatRate(point.rate)}</span>
            <span className="text-text-subtle">
              {' '}
              · {point.replies} of {point.sent}
            </span>
          </span>
        </li>
      ))}
    </ul>
  )
}
