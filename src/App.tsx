import { useEffect, useState } from 'react'
import { RouterProvider } from 'react-router-dom'
import { router } from '@/app/router'
import { db } from '@/db/database'
import { useThemeStore } from '@/stores/themeStore'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'

type DbState = 'loading' | 'ready' | 'error'

export function App() {
  const [dbState, setDbState] = useState<DbState>('loading')

  useEffect(() => {
    let cancelled = false
    db.open()
      .then(() => {
        if (!cancelled) setDbState('ready')
      })
      .catch(() => {
        if (!cancelled) setDbState('error')
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    void useThemeStore.getState().init()
  }, [])

  if (dbState === 'loading') {
    return (
      <div className="flex min-h-full items-center justify-center bg-bg" role="status">
        <p className="text-sm text-text-muted">Opening your workspace…</p>
      </div>
    )
  }

  if (dbState === 'error') {
    return (
      <div className="flex min-h-full items-center justify-center bg-bg px-4">
        <EmptyState
          title="Browser storage is unavailable"
          description="TrackHire could not open its local database. This can happen in private windows or when site data is blocked. Allow site storage for this page, then try again."
          action={
            <Button variant="primary" onClick={() => window.location.reload()}>
              Try again
            </Button>
          }
        />
      </div>
    )
  }

  return <RouterProvider router={router} />
}
