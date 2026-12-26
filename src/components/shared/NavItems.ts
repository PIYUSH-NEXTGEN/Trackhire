import type { LucideIcon } from 'lucide-react'
import {
  Activity,
  BarChart3,
  Briefcase,
  Calendar,
  ClipboardList,
  DatabaseBackup,
  LayoutDashboard,
  Send,
  Settings,
  Target,
  Users,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

export interface NavGroup {
  label: string
  items: NavItem[]
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Workspace',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/applications', label: 'Applications', icon: Briefcase },
      { to: '/outreach', label: 'Outreach', icon: Send },
      { to: '/contacts', label: 'Contacts', icon: Users },
      { to: '/interviews', label: 'Interviews', icon: ClipboardList },
      { to: '/calendar', label: 'Calendar', icon: Calendar },
    ],
  },
  {
    label: 'Insights',
    items: [
      { to: '/analytics', label: 'Analytics', icon: BarChart3 },
      { to: '/activity', label: 'Activity', icon: Activity },
      { to: '/goals', label: 'Goals', icon: Target },
    ],
  },
  {
    label: 'Preferences',
    items: [
      { to: '/settings', label: 'Settings', icon: Settings },
      { to: '/backup', label: 'Backup & Restore', icon: DatabaseBackup },
    ],
  },
]
