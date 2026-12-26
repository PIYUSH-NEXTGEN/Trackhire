import { format } from 'date-fns'
import {
  HEATMAP_CATEGORIES,
  type Heatmap,
  type HeatmapCategory,
  type HeatmapLevel,
} from '@/services/analytics/activityHeatmap'
import { fromLocalDate } from '@/lib/dates'
import { cn } from '@/lib/cn'

const LEVEL_BACKGROUND: Record<HeatmapLevel, string> = {
  0: 'var(--m-surface-muted)',
  1: 'color-mix(in srgb, var(--m-accent) 25%, transparent)',
  2: 'color-mix(in srgb, var(--m-accent) 45%, transparent)',
  3: 'color-mix(in srgb, var(--m-accent) 70%, transparent)',
  4: 'var(--m-accent)',
}

export interface ActivityHeatmapProps {
  heatmap: Heatmap
  category: HeatmapCategory
  onCategoryChange: (category: HeatmapCategory) => void
  /** Singular unit for the selected category, e.g. "application". */
  unit: string
}

function countLabel(count: number, unit: string): string {
  return `${count} ${count === 1 ? unit : `${unit}s`}`
}

export function ActivityHeatmap({
  heatmap,
  category,
  onCategoryChange,
  unit,
}: ActivityHeatmapProps) {
  const totalLabel = countLabel(heatmap.total, unit)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Heatmap activity category"
          className="flex w-fit flex-wrap rounded-md border border-border bg-surface p-0.5"
        >
          {HEATMAP_CATEGORIES.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={category === item.value}
              onClick={() => onCategoryChange(item.value)}
              className={cn(
                'inline-flex h-7 items-center rounded px-2.5 text-xs font-medium transition-colors',
                category === item.value
                  ? 'bg-accent-soft text-accent'
                  : 'text-text-muted hover:text-text',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-text-muted">{totalLabel} in the last 12 months</p>
      </div>

      <div className="overflow-x-auto pb-1">
        <div
          className="grid w-max grid-flow-col grid-rows-7 gap-1"
          role="img"
          aria-label={`Activity heatmap: ${totalLabel} in the last 12 months`}
        >
          {heatmap.weeks.map((week, weekIndex) =>
            week.map((day) => (
              <div
                key={day.date}
                title={
                  day.inRange
                    ? `${format(fromLocalDate(day.date), 'MMM d, yyyy')}: ${countLabel(day.count, unit)}`
                    : undefined
                }
                data-date={day.date}
                data-level={day.level}
                className={cn('h-2.5 w-2.5 rounded-[2px]', !day.inRange && 'opacity-0')}
                style={{ backgroundColor: LEVEL_BACKGROUND[day.level] }}
                data-week={weekIndex}
              />
            )),
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 text-[11px] text-text-subtle" aria-hidden="true">
        <span>Less</span>
        {([0, 1, 2, 3, 4] as HeatmapLevel[]).map((level) => (
          <span
            key={level}
            className="h-2.5 w-2.5 rounded-[2px]"
            style={{ backgroundColor: LEVEL_BACKGROUND[level] }}
          />
        ))}
        <span>More</span>
      </div>
    </div>
  )
}
