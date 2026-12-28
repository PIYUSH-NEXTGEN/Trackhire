import { useEffect, useState } from 'react'
import { RouterProvider } from 'react-router-dom'
import { Analytics } from '@vercel/analytics/react'
import { router } from '@/app/router'
import { db } from '@/db/database'
import { useThemeStore } from '@/stores/themeStore'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'

type DbState = 'loading' | 'ready' | 'error'
type DbErrorReason = 'unavailable' | 'timeout'

export const DB_OPEN_TIMEOUT_MS = 10_000

export function App() {
  const [dbState, setDbState] = useState<DbState>('loading')
  const [dbErrorReason, setDbErrorReason] = useState<DbErrorReason | null>(null)

  useEffect(() => {
    let cancelled = false
    const timeout = window.setTimeout(() => {
      if (cancelled) return
      setDbErrorReason('timeout')
      setDbState('error')
    }, DB_OPEN_TIMEOUT_MS)

    db.open()
      .then(() => {
        if (cancelled) return
        window.clearTimeout(timeout)
        setDbErrorReason(null)
        setDbState('ready')
      })
      .catch(() => {
        if (cancelled) return
        window.clearTimeout(timeout)
        setDbErrorReason('unavailable')
        setDbState('error')
      })
    return () => {
      cancelled = true
      window.clearTimeout(timeout)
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
          description={
            dbErrorReason === 'timeout'
              ? 'Trackit took too long to open its local database. Close other Trackit tabs or windows, check that site storage is allowed, then try again.'
              : 'Trackit could not open its local database. This can happen in private windows or when site data is blocked. Allow site storage for this page, then try again.'
          }
          action={
            <Button variant="primary" onClick={() => window.location.reload()}>
              Try again
            </Button>
          }
        />
      </div>
    )
  }

  const isLocalHost = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(
    window.location.hostname,
  )

  return (
    <>
      <RouterProvider router={router} />
      {import.meta.env.PROD && !isLocalHost ? <Analytics /> : null}
    </>
  )
}
