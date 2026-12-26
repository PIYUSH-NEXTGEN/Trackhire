import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <EmptyState
        icon={<Compass size={28} aria-hidden="true" />}
        title="Page not found"
        description="This address does not match any page in TrackHire."
        action={
          <Link
            to="/dashboard"
            className="inline-flex h-9 items-center rounded-md bg-accent px-3.5 text-sm font-medium text-accent-text hover:bg-accent-hover"
          >
            Go to Dashboard
          </Link>
        }
      />
    </div>
  )
}
