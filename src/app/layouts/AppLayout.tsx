import { Suspense, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { BackupReminder } from '@/components/shared/BackupReminder'
import { SiteNavbar } from '@/components/shared/SiteNavbar'

function resolvePageTitle(pathname: string): string | null {
  if (pathname === '/dashboard') return 'Dashboard'
  if (pathname === '/applications') return 'Applications'
  if (pathname.startsWith('/applications/')) return 'Application details'
  if (pathname === '/calendar') return 'Calendar'
  if (pathname === '/settings') return 'Settings'
  return null
}

function resolveActiveNav(pathname: string): number {
  if (pathname === '/dashboard' || pathname.startsWith('/applications')) return 1
  if (pathname === '/calendar') return 2
  if (pathname === '/settings') return 3
  return 0
}

export function AppLayout() {
  const location = useLocation()

  useEffect(() => {
    const title = resolvePageTitle(location.pathname)
    document.title = title ? `${title} — TrackHire` : 'TrackHire'
  }, [location.pathname])

  return (
    <div className="flex min-h-full flex-col bg-bg">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-accent-text"
      >
        Skip to main content
      </a>

      <SiteNavbar
        headerClassName="sticky top-0 z-30 h-20"
        active={resolveActiveNav(location.pathname)}
      />
      <BackupReminder />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-4 pb-12 pt-4 focus:outline-none sm:px-6 lg:px-8 lg:pb-16"
      >
        <div key={location.pathname} className="motion-page">
          <Suspense
            fallback={
              <p role="status" className="py-10 text-center text-sm text-text-muted">
                Loading page…
              </p>
            }
          >
            <Outlet />
          </Suspense>
        </div>
      </main>
    </div>
  )
}
