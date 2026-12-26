import type { LucideIcon } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState } from '@/components/ui/EmptyState'
import { Badge } from '@/components/ui/Badge'

export interface PlannedFeatureProps {
  title: string
  description: string
  phase: string
  icon: LucideIcon
}

/** Temporarily renders a clear "not built yet" state for routes planned in later phases. */
export function PlannedFeature({ title, description, phase, icon: Icon }: PlannedFeatureProps) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={title}
        description={description}
        actions={<Badge tone="accent">{phase}</Badge>}
      />
      <EmptyState
        icon={<Icon size={28} aria-hidden="true" />}
        title="This section is not built yet"
        description={`${title} is planned for ${phase}. Nothing is shown here yet so that incomplete features are not presented as finished.`}
      />
    </div>
  )
}
