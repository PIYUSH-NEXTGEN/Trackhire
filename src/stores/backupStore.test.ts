import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getBackupReminderState } from '@/services/backup/backupReminder'

vi.mock('@/services/backup/backupReminder', () => ({
  getBackupReminderState: vi.fn(),
}))

import { useBackupReminderStore } from '@/stores/backupStore'

const mockedGetState = vi.mocked(getBackupReminderState)

beforeEach(() => {
  mockedGetState.mockReset()
  useBackupReminderStore.setState({ status: null, dismissed: false })
})

describe('backup reminder store', () => {
  it('refreshes and stores the due state', async () => {
    mockedGetState.mockResolvedValue({
      lastBackupAt: null,
      due: true,
      reason: 'never',
    })

    await useBackupReminderStore.getState().refresh()

    expect(useBackupReminderStore.getState().status).toEqual({
      lastBackupAt: null,
      due: true,
      reason: 'never',
    })
  })

  it('keeps the previous state when reading storage fails', async () => {
    const previous = { lastBackupAt: '2026-12-01T10:00:00.000Z', due: true, reason: 'old' } as const
    useBackupReminderStore.setState({ status: previous })
    mockedGetState.mockRejectedValue(new Error('blocked'))
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    await expect(useBackupReminderStore.getState().refresh()).resolves.toBeUndefined()

    expect(useBackupReminderStore.getState().status).toEqual(previous)
    errorSpy.mockRestore()
  })

  it('ignores a stale refresh that finishes after an export', async () => {
    let resolveRefresh: (value: Awaited<ReturnType<typeof getBackupReminderState>>) => void =
      () => undefined
    mockedGetState.mockReturnValue(
      new Promise((resolve) => {
        resolveRefresh = resolve
      }),
    )

    const pending = useBackupReminderStore.getState().refresh()
    useBackupReminderStore.getState().markExported('2026-12-28T10:00:00.000Z')
    resolveRefresh({ lastBackupAt: null, due: true, reason: 'never' })
    await pending

    expect(useBackupReminderStore.getState().status).toEqual({
      lastBackupAt: '2026-12-28T10:00:00.000Z',
      due: false,
      reason: null,
    })
  })

  it('clears the reminder after an export and dismisses it on request', () => {
    useBackupReminderStore.setState({
      status: { lastBackupAt: null, due: true, reason: 'never' },
      dismissed: false,
    })

    useBackupReminderStore.getState().dismiss()
    expect(useBackupReminderStore.getState().dismissed).toBe(true)

    useBackupReminderStore.getState().markExported('2026-12-28T10:00:00.000Z')
    expect(useBackupReminderStore.getState()).toMatchObject({
      status: { lastBackupAt: '2026-12-28T10:00:00.000Z', due: false, reason: null },
      dismissed: false,
    })
  })
})
