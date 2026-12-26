export interface VerticalBarPoint {
  key: string
  /** Short axis label, e.g. "Dec 22" or "Dec". */
  label: string
  /** Full period label for tooltips and screen readers. */
  title: string
  value: number
}

export interface VerticalBarChartProps {
  points: VerticalBarPoint[]
  /** Singular unit for accessible labels, e.g. "application". */
  unit: string
  ariaLabel: string
  color?: string
}

/**
 * Lightweight CSS bar chart for time series. Bars share the available width so the
 * latest period is always visible. Axis labels are thinned out when there are many
 * bars; every bar keeps its full label for screen readers and tooltips.
 */
export function VerticalBarChart({
  points,
  unit,
  ariaLabel,
  color = 'var(--m-accent)',
}: VerticalBarChartProps) {
  const max = Math.max(1, ...points.map((point) => point.value))
  const labelStride = Math.max(1, Math.ceil(points.length / 8))

  return (
    <ul aria-label={ariaLabel} className="flex items-end gap-1 pt-1">
      {points.map((point, index) => {
        const height = point.value === 0 ? 0 : Math.max(3, (point.value / max) * 100)
        const unitLabel = `${point.value} ${point.value === 1 ? unit : `${unit}s`}`
        const showLabel = (points.length - 1 - index) % labelStride === 0
        return (
          <li
            key={point.key}
            aria-label={`${point.title}: ${unitLabel}`}
            title={`${point.title}: ${unitLabel}`}
            className="flex min-w-0 flex-1 flex-col items-center gap-1"
          >
            <span className="h-4 text-[10px] tabular-nums leading-4 text-text-subtle" aria-hidden="true">
              {point.value > 0 ? point.value : ''}
            </span>
            <div className="flex h-28 w-full items-end justify-center" aria-hidden="true">
              <div
                className="w-full max-w-7 rounded-t-sm"
                style={{ height: `${height}%`, backgroundColor: color }}
              />
            </div>
            <span
              className="h-3.5 whitespace-nowrap text-[10px] leading-3.5 text-text-subtle"
              aria-hidden="true"
            >
              {showLabel ? point.label : ''}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
