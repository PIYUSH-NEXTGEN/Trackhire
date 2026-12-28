import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '@/db/database'
import { downloadTextFile } from '@/lib/download'
import { BackupRestorePanel } from '@/features/backup/BackupRestorePanel'
import { SEARCH_COUNTS_STORAGE_KEY } from '@/features/landing/searchCounts'
import { useBackupReminderStore } from '@/stores/backupStore'
import type { BackupFile } from '@/services/backup/backupSchema'

vi.mock('@/lib/download', () => ({
  downloadTextFile: vi.fn(),
}))

const downloadMock = vi.mocked(downloadTextFile)
const STAMP = '2026-12-20T10:00:00.000Z'

const counts = {
  applied: 0,
  outreach: 0,
  replied: 0,
  interviews: 0,
  rejected: 0,
  offers: 0,
}

function makeBackupFile(overrides: Partial<BackupFile> = {}): BackupFile {
  return {
    format: 'trackhire-backup',
    formatVersion: 1,
    schemaVersion: 1,
    exportedAt: STAMP,
    appVersion: '0.1.0',
    data: {
      savedLinks: [
        {
          id: 'job-1',
          kind: 'jobPortal',
          url: 'https://jobs.example/view/1',
          createdAt: STAMP,
          updatedAt: STAMP,
        },
        {
          id: 'dm-1',
          kind: 'coldDm',
          url: 'https://chat.example/dm/1',
          followUpDays: 3,
          createdAt: STAMP,
          updatedAt: STAMP,
        },
      ],
      searchCounts: counts,
    },
    ...overrides,
  }
}

function makeFile(name: string, content: string): File {
  const file = new File([content], name, { type: 'application/json' })
  Object.defineProperty(file, 'text', { value: async () => content })
  return file
}

async function uploadBackup(user: ReturnType<typeof userEvent.setup>, file: File) {
  const input = screen.getByLabelText('Choose backup file')
  await user.upload(input, file)
}

beforeEach(async () => {
  downloadMock.mockReset()
  useBackupReminderStore.setState({ status: null, dismissed: false })
  await db.savedLinks.clear()
  await db.preferences.clear()
  localStorage.clear()
})

afterEach(async () => {
  vi.restoreAllMocks()
  await db.savedLinks.clear()
  await db.preferences.clear()
  localStorage.clear()
})

function renderPanel() {
  return render(<BackupRestorePanel />)
}

describe('BackupRestorePanel export', () => {
  it('exports job links by default and includes cold DM links when ticked', async () => {
    const user = userEvent.setup()
    await db.savedLinks.bulkAdd(makeBackupFile().data.savedLinks)
    renderPanel()
    await screen.findByText('No backup exported yet')

    await user.click(screen.getByRole('button', { name: /Export JSON backup/i }))
    await waitFor(() => expect(downloadMock).toHaveBeenCalledTimes(1))
    const first = JSON.parse(downloadMock.mock.calls[0]![1] as string)
    expect(first.data.savedLinks.map((link: { id: string }) => link.id)).toEqual(['job-1'])

    const includeColdDm = screen.getByRole('checkbox', {
      name: /Include Cold DM links in exports/i,
    })
    await waitFor(() => expect(includeColdDm).toBeEnabled())
    await user.click(includeColdDm)
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Export JSON backup/i })).toBeEnabled(),
    )
    await user.click(screen.getByRole('button', { name: /Export JSON backup/i }))
    await waitFor(() => expect(downloadMock).toHaveBeenCalledTimes(2))
    const second = JSON.parse(downloadMock.mock.calls[1]![1] as string)
    expect(second.data.savedLinks.map((link: { id: string }) => link.id)).toEqual([
      'dm-1',
      'job-1',
    ])
    expect(second.data.savedLinks[0].followUpDays).toBe(3)
    expect(await screen.findByText(/Backup exported: trackhire-backup-/i)).toBeInTheDocument()
  })
})

describe('BackupRestorePanel import validation', () => {
  it('rejects malformed and duplicate-link files before changing data', async () => {
    const user = userEvent.setup()
    await db.savedLinks.add(makeBackupFile().data.savedLinks[0]!)
    renderPanel()
    await screen.findByText('No backup exported yet')

    await uploadBackup(user, makeFile('broken.json', '{not json'))
    expect(await screen.findByRole('alert')).toHaveTextContent('This file is not valid JSON.')

    const duplicateBackup = makeBackupFile()
    duplicateBackup.data.savedLinks = [
      duplicateBackup.data.savedLinks[0]!,
      { ...duplicateBackup.data.savedLinks[0]!, id: 'job-2' },
    ]
    await uploadBackup(user, makeFile('duplicate.json', JSON.stringify(duplicateBackup)))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This backup contains duplicate IDs or links.',
    )
    expect(screen.queryByText('Backup preview')).not.toBeInTheDocument()
    expect(await db.savedLinks.count()).toBe(1)
  })

  it('ignores an older file that finishes loading after a newer selection', async () => {
    const user = userEvent.setup()
    let resolveStaleText: (value: string) => void = () => undefined
    const staleText = new Promise<string>((resolve) => {
      resolveStaleText = resolve
    })
    const staleFile = new File([''], 'old-broken.json', { type: 'application/json' })
    Object.defineProperty(staleFile, 'text', { value: () => staleText })
    renderPanel()
    await screen.findByText('No backup exported yet')

    await uploadBackup(user, staleFile)
    await uploadBackup(user, makeFile('newer.json', JSON.stringify(makeBackupFile())))

    expect(await screen.findByText('newer.json')).toBeInTheDocument()
    expect(await screen.findByText('Backup preview')).toBeInTheDocument()

    await act(async () => {
      resolveStaleText('{not json')
      await Promise.resolve()
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText('newer.json')).toBeInTheDocument()
    expect(screen.getByText('Backup preview')).toBeInTheDocument()
  })
})

describe('BackupRestorePanel import flows', () => {
  it('previews and merges a valid backup into the database', async () => {
    const user = userEvent.setup()
    const backup = makeBackupFile()
    backup.data.searchCounts = { ...counts, applied: 5, outreach: 2 }
    renderPanel()
    await screen.findByText('No backup exported yet')

    await uploadBackup(user, makeFile('merge.json', JSON.stringify(backup)))
    expect(await screen.findByText('Backup preview')).toBeInTheDocument()
    expect(screen.getByText('merge.json')).toBeInTheDocument()
    expect(screen.getByText(/2 new links will be added/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Merge backup' }))

    expect(
      await screen.findByText('Import complete: 2 entries added, 0 skipped.'),
    ).toBeInTheDocument()
    expect(await db.savedLinks.count()).toBe(2)
    expect(JSON.parse(localStorage.getItem(SEARCH_COUNTS_STORAGE_KEY) ?? '{}')).toMatchObject({
      applied: 5,
      outreach: 2,
    })
    expect(screen.queryByText('Backup preview')).not.toBeInTheDocument()
  })

  it('requires confirmation before replacing all data and keeps data when cancelled', async () => {
    const user = userEvent.setup()
    await db.savedLinks.add({
      id: 'old-link',
      kind: 'jobPortal',
      url: 'https://old.example/job',
      createdAt: STAMP,
      updatedAt: STAMP,
    })
    const backup = makeBackupFile()
    backup.data.searchCounts = { ...counts, offers: 1 }
    renderPanel()
    await screen.findByText('No backup exported yet')

    await uploadBackup(user, makeFile('replace.json', JSON.stringify(backup)))
    expect(await screen.findByText('Backup preview')).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: /Replace all data/i }))
    await user.click(screen.getByRole('button', { name: 'Replace all data' }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/replace\.json/i)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.getByText('Backup preview')).toBeInTheDocument()
    expect(await db.savedLinks.count()).toBe(1)
    expect(await db.savedLinks.get('old-link')).toBeDefined()

    await user.click(screen.getByRole('button', { name: 'Replace all data' }))
    const confirmDialog = await screen.findByRole('dialog')
    await user.click(within(confirmDialog).getByRole('button', { name: 'Replace all data' }))

    expect(
      await screen.findByText('Import complete: all data was replaced with 2 entries.'),
    ).toBeInTheDocument()
    expect(await db.savedLinks.get('old-link')).toBeUndefined()
    expect((await db.savedLinks.toArray()).map((link) => link.id).sort()).toEqual([
      'dm-1',
      'job-1',
    ])
    expect(JSON.parse(localStorage.getItem(SEARCH_COUNTS_STORAGE_KEY) ?? '{}').offers).toBe(1)
  })
})
