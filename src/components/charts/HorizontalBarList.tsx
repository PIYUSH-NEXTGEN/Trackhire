import type { BreakdownItem } from '@/services/analytics/analytics'

export interface HorizontalBarListProps {
  items: BreakdownItem[]
  ariaLabel: string
  color?: string
  emptyMessage?: string
  labelWidthClass?: string
}

function shareLabel(share: number | null): string {
  if (share === null) return ''
  return share > 0 && share < 0.5 ? '<1%' : `${Math.round(share)}%`
}

/** Horizontal bars for breakdowns (applications by source, status, company, and so on). */
export function HorizontalBarList({
  items,
  ariaLabel,
  color = 'var(--m-accent)',
  emptyMessage = 'No records in this range.',
  labelWidthClass = 'w-28',
}: HorizontalBarListProps) {
  if (items.length === 0) {
    return <p className="text-sm text-text-muted">{emptyMessage}</p>
  }

  const max = Math.max(1, ...items.map((item) => item.count))

  return (
    <ul aria-label={ariaLabel} className="flex flex-col gap-2.5">
      {items.map((item) => {
        const width = item.count === 0 ? 0 : Math.max(3, (item.count / max) * 100)
        return (
          <li key={item.label} className="flex items-center gap-3">
            <span
              className={`${labelWidthClass} shrink-0 truncate text-xs text-text-muted`}
              title={item.label}
            >
              {item.label}
            </span>
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
              <div
                className="h-full rounded-full"
                style={{ width: `${width}%`, backgroundColor: color }}
              />
            </div>
            <span className="w-20 shrink-0 text-right text-xs text-text">
              <span className="font-medium">{item.count}</span>
              {item.share !== null && (
                <span className="text-text-subtle"> · {shareLabel(item.share)}</span>
              )}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
