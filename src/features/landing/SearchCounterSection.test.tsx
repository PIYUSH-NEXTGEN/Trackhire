import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '@/db/database'
import { downloadTextFile } from '@/lib/download'
import { SearchCounterSection } from '@/features/landing/SearchCounterSection'
import { useBackupReminderStore } from '@/stores/backupStore'
import { SEARCH_COUNTS_STORAGE_KEY } from '@/features/landing/searchCounts'

vi.mock('@/lib/download', () => ({
  downloadTextFile: vi.fn(),
}))

const downloadMock = vi.mocked(downloadTextFile)

beforeEach(async () => {
  downloadMock.mockReset()
  useBackupReminderStore.setState({ status: null, dismissed: false })
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: false })),
  )
  await db.savedLinks.clear()
  await db.preferences.clear()
  localStorage.clear()
})

afterEach(async () => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  await db.savedLinks.clear()
  await db.preferences.clear()
  localStorage.clear()
})

function renderSection() {
  return render(<SearchCounterSection themeStyle={{}} isDark={false} />)
}

describe('SearchCounterSection backup export', () => {
  it('includes job links by default and adds cold DM links only when ticked', async () => {
    const user = userEvent.setup()
    const stamp = '2026-12-20T10:00:00.000Z'
    await db.savedLinks.bulkAdd([
      {
        id: 'job-1',
        kind: 'jobPortal',
        url: 'https://jobs.example/view/1',
        createdAt: stamp,
        updatedAt: stamp,
      },
      {
        id: 'dm-1',
        kind: 'coldDm',
        url: 'https://chat.example/dm/1',
        followUpDays: 3,
        createdAt: stamp,
        updatedAt: stamp,
      },
    ])
    renderSection()

    await user.click(screen.getByRole('button', { name: /Export backup/i }))
    await waitFor(() => expect(downloadMock).toHaveBeenCalledTimes(1))

    const firstBackup = JSON.parse(downloadMock.mock.calls[0]![1] as string)
    expect(firstBackup.data.savedLinks.map((link: { id: string }) => link.id)).toEqual(['job-1'])

    const includeColdDm = screen.getByRole('checkbox', {
      name: /Include Cold DM links in exports/i,
    })
    await waitFor(() => expect(includeColdDm).toBeEnabled())
    await user.click(includeColdDm)
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Export backup/i })).toBeEnabled(),
    )
    await user.click(screen.getByRole('button', { name: /Export backup/i }))
    await waitFor(() => expect(downloadMock).toHaveBeenCalledTimes(2))

    const secondBackup = JSON.parse(downloadMock.mock.calls[1]![1] as string)
    expect(secondBackup.data.savedLinks.map((link: { id: string }) => link.id)).toEqual([
      'dm-1',
      'job-1',
    ])
    expect(secondBackup.data.savedLinks[0].followUpDays).toBe(3)
  })

  it('shows an error and leaves saved counts alone when exporting fails', async () => {
    const user = userEvent.setup()
    downloadMock.mockImplementation(() => {
      throw new Error('download blocked')
    })
    renderSection()

    await user.click(screen.getByRole('button', { name: /Export backup/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not export the backup. Your data is unchanged.',
    )
  })

  it('exports visible counters even when browser storage rejected saving them', async () => {
    const user = userEvent.setup()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota exceeded', 'QuotaExceededError')
    })
    renderSection()
    await screen.findAllByRole('alert')

    await user.click(screen.getByRole('button', { name: 'Increase Jobs applied by 1' }))
    expect(screen.getByRole('textbox', { name: 'Jobs applied' })).toHaveValue('1')

    await user.click(screen.getByRole('button', { name: /Export backup/i }))
    await waitFor(() => expect(downloadMock).toHaveBeenCalledTimes(1))

    const backup = JSON.parse(downloadMock.mock.calls[0]![1] as string)
    expect(backup.data.searchCounts.applied).toBe(1)
  })
})

describe('SearchCounterSection counter saving', () => {
  it('shows an inline warning when the browser rejects counter saves', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota exceeded', 'QuotaExceededError')
    })

    renderSection()

    const alerts = await screen.findAllByRole('alert')
    expect(
      alerts.some((alert) =>
        alert.textContent?.includes('Counters could not be saved in this browser'),
      ),
    ).toBe(true)
  })

  it('does not overwrite stored counters when reading them fails', async () => {
    const stored = new Map([
      [
        SEARCH_COUNTS_STORAGE_KEY,
        JSON.stringify({ applied: 9, outreach: 0, replied: 0, interviews: 0, rejected: 0, offers: 0 }),
      ],
    ])
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key, value) => {
      stored.set(key, value)
    })
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('storage blocked', 'SecurityError')
    })

    renderSection()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Counters could not be read from this browser.',
    )
    expect(setItem).not.toHaveBeenCalled()
    expect(JSON.parse(stored.get(SEARCH_COUNTS_STORAGE_KEY) ?? '{}').applied).toBe(9)
  })

  it('persists counter changes and keeps values within the allowed range', async () => {
    const user = userEvent.setup()
    renderSection()

    await user.click(screen.getByRole('button', { name: 'Increase Jobs applied by 1' }))
    await user.click(screen.getByRole('button', { name: 'Increase Jobs applied by 1' }))

    expect(screen.getByRole('textbox', { name: 'Jobs applied' })).toHaveValue('2')
    expect(JSON.parse(localStorage.getItem(SEARCH_COUNTS_STORAGE_KEY) ?? '{}').applied).toBe(2)
  })

  it('updates visible counters when another tab changes the stored tally', async () => {
    renderSection()
    expect(screen.getByRole('textbox', { name: 'Jobs applied' })).toHaveValue('0')

    localStorage.setItem(
      SEARCH_COUNTS_STORAGE_KEY,
      JSON.stringify({ applied: 4, outreach: 0, replied: 0, interviews: 0, rejected: 0, offers: 0 }),
    )
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: SEARCH_COUNTS_STORAGE_KEY }))
    })

    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Jobs applied' })).toHaveValue('4'),
    )
  })
})
