import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { getBackupReminderState } from '@/services/backup/backupReminder'

vi.mock('@/services/backup/backupReminder', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/backup/backupReminder')>()),
  getBackupReminderState: vi.fn(),
}))

import { BackupReminder } from '@/components/shared/BackupReminder'
import { useBackupReminderStore } from '@/stores/backupStore'

const mockedGetState = vi.mocked(getBackupReminderState)

beforeEach(() => {
  mockedGetState.mockReset()
  useBackupReminderStore.setState({ status: null, dismissed: false })
})

afterEach(() => {
  useBackupReminderStore.setState({ status: null, dismissed: false })
})

function renderReminder(path = '/dashboard') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <BackupReminder />
    </MemoryRouter>,
  )
}

describe('BackupReminder', () => {
  it('shows a reminder for a workspace that never exported and can be dismissed', async () => {
    const user = userEvent.setup()
    mockedGetState.mockResolvedValue({ lastBackupAt: null, due: true, reason: 'never' })
    renderReminder()

    const region = await screen.findByRole('region', { name: 'Backup reminder' })
    expect(region).toHaveTextContent('You have not exported a backup yet.')
    expect(screen.getByRole('link', { name: 'Back up now' })).toHaveAttribute(
      'href',
      '/settings#backup',
    )

    await user.click(screen.getByRole('button', { name: 'Dismiss backup reminder' }))
    expect(screen.queryByRole('region', { name: 'Backup reminder' })).not.toBeInTheDocument()
  })

  it('explains an old backup and stays hidden on the Settings page', async () => {
    mockedGetState.mockResolvedValue({
      lastBackupAt: '2026-01-01T00:00:00.000Z',
      due: true,
      reason: 'old',
    })

    const first = renderReminder()
    expect(await screen.findByRole('region', { name: 'Backup reminder' })).toHaveTextContent(
      'Your last backup export was more than 14 days ago.',
    )
    first.unmount()

    useBackupReminderStore.setState({ dismissed: false })
    renderReminder('/settings')
    expect(mockedGetState).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('region', { name: 'Backup reminder' })).not.toBeInTheDocument()
  })
})
