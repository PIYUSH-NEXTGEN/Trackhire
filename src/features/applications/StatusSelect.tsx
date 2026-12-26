import { APPLICATION_STATUSES, type ApplicationStatus } from '@/types/domain'
import { cn } from '@/lib/cn'

export interface StatusSelectProps {
  value: ApplicationStatus
  onChange: (status: ApplicationStatus) => void
  label: string
  disabled?: boolean
  className?: string
}

export function StatusSelect({ value, onChange, label, disabled, className }: StatusSelectProps) {
  return (
    <select
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(event) => {
        const next = event.target.value as ApplicationStatus
        if (next !== value) onChange(next)
      }}
      className={cn(
        'h-8 max-w-44 rounded-md border border-border bg-surface px-2 text-xs text-text transition-colors',
        'hover:border-border-strong focus-visible:border-accent',
        'disabled:cursor-not-allowed disabled:opacity-60',
        className,
      )}
    >
      {APPLICATION_STATUSES.map((status) => (
        <option key={status} value={status}>
          {status}
        </option>
      ))}
    </select>
  )
}
