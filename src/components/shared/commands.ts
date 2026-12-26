import type { LucideIcon } from 'lucide-react'
import { CalendarClock, Plus, Search, Send, UserPlus } from 'lucide-react'
import { NAV_GROUPS } from '@/components/shared/NavItems'

export interface PaletteCommand {
  id: string
  label: string
  group: 'Actions' | 'Go to'
  /** Extra words that should match this command in search. */
  keywords: string
  icon: LucideIcon
  /** Route to open. Some actions use a query flag that opens a form dialog. */
  to: string
}

const ACTIONS: PaletteCommand[] = [
  {
    id: 'add-application',
    label: 'Add application',
    group: 'Actions',
    keywords: 'new create job apply',
    icon: Plus,
    to: '/applications?new=1',
  },
  {
    id: 'add-outreach',
    label: 'Add outreach',
    group: 'Actions',
    keywords: 'new create email dm cold message',
    icon: Send,
    to: '/outreach?new=1',
  },
  {
    id: 'add-contact',
    label: 'Add contact',
    group: 'Actions',
    keywords: 'new create person recruiter company',
    icon: UserPlus,
    to: '/contacts?new=1',
  },
  {
    id: 'add-followup',
    label: 'Schedule follow-up',
    group: 'Actions',
    keywords: 'new create reminder task calendar',
    icon: CalendarClock,
    to: '/calendar?new=1',
  },
]

/** "Search applications" focuses the Applications search box. */
const SEARCH_APPLICATIONS: PaletteCommand = {
  id: 'search-applications',
  label: 'Search applications',
  group: 'Actions',
  keywords: 'find filter jobs',
  icon: Search,
  to: '/applications?focus=search',
}

const EXTRA_KEYWORDS: Record<string, string> = {
  '/applications': 'jobs apply search',
  '/outreach': 'emails dms cold messages',
  '/contacts': 'people recruiters companies',
  '/interviews': 'rounds rounds prep',
  '/calendar': 'follow-ups reminders tasks',
  '/analytics': 'charts rates conversion insights',
  '/activity': 'history timeline events',
  '/goals': 'targets streaks daily weekly',
  '/settings': 'theme appearance dark light',
  '/backup': 'export import csv restore json',
}

const NAVIGATION: PaletteCommand[] = NAV_GROUPS.flatMap((group) =>
  group.items.map((item) => ({
    id: `nav-${item.to}`,
    label: `Open ${item.label}`,
    group: 'Go to' as const,
    keywords: `${item.label} page ${group.label} ${EXTRA_KEYWORDS[item.to] ?? ''}`,
    icon: item.icon,
    to: item.to,
  })),
)

export const PALETTE_COMMANDS: PaletteCommand[] = [...ACTIONS, SEARCH_APPLICATIONS, ...NAVIGATION]

/** Filters commands by query. Every word in the query must match label, keywords, or group. */
export function filterCommands(commands: PaletteCommand[], query: string): PaletteCommand[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (terms.length === 0) return commands
  return commands.filter((command) => {
    const haystack = `${command.label} ${command.keywords} ${command.group}`.toLowerCase()
    return terms.every((term) => haystack.includes(term))
  })
}
