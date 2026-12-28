import { Link } from 'react-router-dom'
import { TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'

export function RouteErrorPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-4">
      <EmptyState
        icon={<TriangleAlert size={28} aria-hidden="true" />}
        title="Something went wrong"
        description="This page could not be opened. Your saved links and counters are still in this browser. Reload the app to try again, or go back to the dashboard."
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button variant="primary" onClick={() => window.location.reload()}>
              Reload app
            </Button>
            <Link
              to="/dashboard"
              className="inline-flex h-9 items-center rounded-md border border-border bg-surface px-3.5 text-sm font-medium text-text hover:bg-surface-hover"
            >
              Go to Dashboard
            </Link>
          </div>
        }
      />
    </div>
  )
}
