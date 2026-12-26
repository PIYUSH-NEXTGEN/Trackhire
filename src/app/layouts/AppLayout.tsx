import { Suspense, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Menu, Search, Sparkles, X } from 'lucide-react'
import { NAV_GROUPS } from '@/components/shared/NavItems'
import { BackupReminder } from '@/components/shared/BackupReminder'
import { CommandPalette } from '@/components/shared/CommandPalette'
import { cn } from '@/lib/cn'

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className="flex h-7 w-7 items-center justify-center rounded-md bg-accent text-accent-text"
        aria-hidden="true"
      >
        <Sparkles size={15} strokeWidth={2.25} />
      </span>
      <span className="text-sm font-semibold tracking-tight text-text">Mirai</span>
    </div>
  )
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-4" aria-label="Main navigation">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-subtle">
            {group.label}
          </p>
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === '/'}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm transition-colors',
                      isActive
                        ? 'bg-accent-soft font-medium text-accent'
                        : 'text-text-muted hover:bg-surface-hover hover:text-text',
                    )
                  }
                >
                  <item.icon size={16} strokeWidth={2} aria-hidden="true" />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

function resolvePageTitle(pathname: string): string | null {
  if (pathname === '/') return 'Dashboard'
  if (pathname === '/applications') return 'Applications'
  if (pathname.startsWith('/applications/')) return 'Application details'
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (pathname === item.to) return item.label
    }
  }
  return null
}

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  useEffect(() => {
    const title = resolvePageTitle(location.pathname)
    document.title = title ? `${title} — Mirai` : 'Mirai'
  }, [location.pathname])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteOpen((open) => !open)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (!mobileOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobileOpen])

  return (
    <div className="flex min-h-full bg-bg">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-accent-text"
      >
        Skip to main content
      </a>

      <aside
        aria-label="Sidebar"
        className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border bg-surface lg:flex"
      >
        <div className="flex h-14 items-center border-b border-border px-4">
          <Brand />
        </div>
        <div className="px-3 pt-3">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="flex w-full items-center justify-between gap-2 rounded-md border border-border px-2.5 py-1.5 text-xs text-text-muted transition-colors hover:bg-surface-hover hover:text-text"
          >
            <span className="flex items-center gap-2">
              <Search size={14} aria-hidden="true" />
              Search commands
            </span>
            <kbd className="rounded border border-border px-1 py-0.5 text-[10px] text-text-subtle">
              Ctrl K
            </kbd>
          </button>
        </div>
        <SidebarNav />
        <div className="border-t border-border px-4 py-3">
          <p className="text-[11px] leading-relaxed text-text-subtle">
            Local-first. Your data stays in this browser.
          </p>
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          />
          <div
            className="relative flex h-full w-64 flex-col border-r border-border bg-surface shadow-xl"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
          >
            <div className="flex h-14 items-center justify-between border-b border-border px-4">
              <Brand />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-md p-1.5 text-text-muted hover:bg-surface-hover hover:text-text"
                aria-label="Close navigation"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="px-3 pt-3">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false)
                  setPaletteOpen(true)
                }}
                className="flex w-full items-center gap-2 rounded-md border border-border px-2.5 py-1.5 text-xs text-text-muted transition-colors hover:bg-surface-hover hover:text-text"
              >
                <Search size={14} aria-hidden="true" />
                Search commands
              </button>
            </div>
            <SidebarNav onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-surface px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-md p-1.5 text-text-muted hover:bg-surface-hover hover:text-text"
            aria-label="Open navigation"
          >
            <Menu size={18} aria-hidden="true" />
          </button>
          <Brand />
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="ml-auto rounded-md p-1.5 text-text-muted hover:bg-surface-hover hover:text-text"
            aria-label="Open command palette"
          >
            <Search size={18} aria-hidden="true" />
          </button>
        </header>
        <BackupReminder />
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-8 lg:py-8"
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

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  )
}
