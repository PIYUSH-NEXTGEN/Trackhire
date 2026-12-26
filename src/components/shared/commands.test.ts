import { describe, expect, it } from 'vitest'
import { PALETTE_COMMANDS, filterCommands } from '@/components/shared/commands'

describe('command palette commands', () => {
  it('includes the required actions and pages', () => {
    const byId = new Map(PALETTE_COMMANDS.map((command) => [command.id, command]))
    expect(byId.get('add-application')?.to).toBe('/applications?new=1')
    expect(byId.get('add-outreach')?.to).toBe('/outreach?new=1')
    expect(byId.get('add-contact')?.to).toBe('/contacts?new=1')
    expect(byId.get('add-followup')?.to).toBe('/calendar?new=1')
    expect(byId.get('search-applications')?.to).toBe('/applications?focus=search')
    expect(byId.get('nav-/')?.label).toBe('Open Dashboard')
    expect(byId.get('nav-/analytics')?.label).toBe('Open Analytics')
    expect(byId.get('nav-/backup')?.label).toBe('Open Backup & Restore')

    const ids = PALETTE_COMMANDS.map((command) => command.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('returns all commands for an empty query', () => {
    expect(filterCommands(PALETTE_COMMANDS, '')).toHaveLength(PALETTE_COMMANDS.length)
    expect(filterCommands(PALETTE_COMMANDS, '   ')).toHaveLength(PALETTE_COMMANDS.length)
  })

  it('matches labels, keywords, and every search term in any order', () => {
    expect(filterCommands(PALETTE_COMMANDS, 'ADD APP').map((c) => c.id)).toEqual([
      'add-application',
    ])
    const backup = filterCommands(PALETTE_COMMANDS, 'backup').map((c) => c.id)
    expect(backup).toContain('nav-/backup')
    expect(filterCommands(PALETTE_COMMANDS, 'csv export').map((c) => c.id)).toEqual([
      'nav-/backup',
    ])
    expect(filterCommands(PALETTE_COMMANDS, 'add contact').map((c) => c.id)).toEqual([
      'add-contact',
    ])
    expect(filterCommands(PALETTE_COMMANDS, 'goal').map((c) => c.id)).toEqual(['nav-/goals'])
    expect(filterCommands(PALETTE_COMMANDS, 'zzzz')).toEqual([])
  })
})
