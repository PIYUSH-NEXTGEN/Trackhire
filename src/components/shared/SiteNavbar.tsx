import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
} from 'react'
import { useNavigate } from 'react-router-dom'
import { Calendar, Home, LayoutDashboard, Settings, X } from 'lucide-react'
import { LiquidNavbar, type LiquidNavItem } from '@/components/ui/liquid-glass-navbar'
import { ThemeSwitch } from '@/components/ui/theme-switch'
import { useThemeStore } from '@/stores/themeStore'

const SITE_NAV_ITEMS: LiquidNavItem[] = [
  {
    label: 'Home',
    href: '/',
    icon: <Home size={18} strokeWidth={1.8} aria-hidden="true" />,
    fx: 'glow',
  },
  {
    label: 'Dashboard',
    href: '/dashboard',
    icon: <LayoutDashboard size={18} strokeWidth={1.8} aria-hidden="true" />,
    fx: 'pop',
  },
  {
    label: 'Calendar',
    href: '/calendar',
    icon: <Calendar size={18} strokeWidth={1.8} aria-hidden="true" />,
    fx: 'wash',
  },
  {
    label: 'Settings',
    href: '/settings',
    icon: <Settings size={18} strokeWidth={1.8} aria-hidden="true" />,
    fx: 'pop',
  },
]

export interface SiteNavbarProps {
  headerClassName?: string
  active?: number
}

export function SiteNavbar({
  headerClassName = 'sticky top-0 z-30 h-20',
  active,
}: SiteNavbarProps) {
  const navigate = useNavigate()
  const resolvedTheme = useThemeStore((state) => state.resolved)
  const setTheme = useThemeStore((state) => state.setTheme)
  const saveError = useThemeStore((state) => state.saveError)
  const clearSaveError = useThemeStore((state) => state.clearSaveError)
  const isDark = resolvedTheme === 'dark'
  const [compactNav, setCompactNav] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches,
  )

  useEffect(() => {
    const media = window.matchMedia('(max-width: 900px)')
    const updateCompact = () => setCompactNav(media.matches)
    updateCompact()
    media.addEventListener('change', updateCompact)
    return () => media.removeEventListener('change', updateCompact)
  }, [])

  const navStyle = useMemo<CSSProperties>(
    () => ({
      '--n-fg': isDark ? '#f8f9fa' : '#212529',
      '--n-fg-soft': isDark ? 'rgba(248, 249, 250, 0.64)' : 'rgba(33, 37, 41, 0.62)',
      maxWidth: 'none',
    }),
    [isDark],
  )

  const navItems = useMemo<LiquidNavItem[]>(
    () =>
      SITE_NAV_ITEMS.map((item) => ({
        ...item,
        onClick: (event: ReactMouseEvent) => {
          if (
            !item.href ||
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
          ) {
            return
          }
          event.preventDefault()
          navigate(item.href)
        },
      })),
    [navigate],
  )

  return (
    <>
      <header className={headerClassName}>
        <div className="mx-auto grid h-full max-w-[1220px] grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 sm:gap-4 sm:px-6">
          <div className="col-start-2 flex w-max items-center justify-center">
            <LiquidNavbar
              items={navItems}
              {...(active === undefined ? { defaultActive: 0 } : { active })}
              trailing={
                <ThemeSwitch
                  checked={isDark}
                  onCheckedChange={(checked) => {
                    void setTheme(checked ? 'dark' : 'light')
                  }}
                />
              }
              tone={isDark ? 'dark' : 'light'}
              compact={compactNav}
              style={navStyle}
            />
          </div>
        </div>
      </header>
      {saveError ? (
        <div
          role="alert"
          className="fixed bottom-4 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-start gap-3 rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text shadow-lg"
        >
          <p className="min-w-0 flex-1">{saveError}</p>
          <button
            type="button"
            onClick={clearSaveError}
            aria-label="Dismiss theme error"
            className="shrink-0 rounded p-0.5 text-text-muted transition-colors hover:bg-surface-hover hover:text-text"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </>
  )
}
