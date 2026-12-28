import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '@/db/database'
import { downloadTextFile } from '@/lib/download'
import { LegacyDataSection } from '@/features/settings/LegacyDataSection'

vi.mock('@/lib/download', () => ({
  downloadTextFile: vi.fn(),
}))

const downloadMock = vi.mocked(downloadTextFile)

beforeEach(async () => {
  downloadMock.mockReset()
  await db.table('companies').clear()
  await db.table('applications').clear()
  await db.savedLinks.clear()
})

afterEach(async () => {
  vi.restoreAllMocks()
  await db.table('companies').clear()
  await db.table('applications').clear()
  await db.savedLinks.clear()
})

describe('LegacyDataSection', () => {
  it('shows counts, exports a copy, and deletes legacy records only after confirmation', async () => {
    const user = userEvent.setup()
    await db.table('companies').bulkAdd([
      { id: 'company-1', name: 'Acme' },
      { id: 'company-2', name: 'Globex' },
    ])
    await db.table('applications').add({ id: 'application-1', position: 'Engineer' })

    render(<LegacyDataSection />)

    expect(await screen.findByText('Companies')).toBeInTheDocument()
    expect(screen.getByText('Applications')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Export legacy data/i })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: /Export legacy data/i }))
    await waitFor(() => expect(downloadMock).toHaveBeenCalledTimes(1))
    const exported = JSON.parse(downloadMock.mock.calls[0]![1] as string)
    expect(exported.format).toBe('trackhire-legacy-export')
    expect(exported.data.companies).toHaveLength(2)
    expect(exported.data.applications).toHaveLength(1)
    expect(await screen.findByText(/Legacy data exported:/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Delete legacy data/i }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/3 legacy records/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Delete legacy data' }))

    expect(await screen.findByText('Legacy data was deleted from this browser.')).toBeInTheDocument()
    expect(await screen.findByText('No legacy records found in this browser.')).toBeInTheDocument()
    expect(await db.table('companies').count()).toBe(0)
    expect(await db.table('applications').count()).toBe(0)
  })

  it('keeps records and reports the failure when export cannot be downloaded', async () => {
    const user = userEvent.setup()
    await db.table('companies').add({ id: 'company-1', name: 'Acme' })
    downloadMock.mockImplementation(() => {
      throw new Error('download blocked')
    })

    render(<LegacyDataSection />)
    await screen.findByText('Companies')
    await user.click(screen.getByRole('button', { name: /Export legacy data/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not export legacy data. Nothing was changed.',
    )
    expect(await db.table('companies').count()).toBe(1)
  })

  it('shows a retryable error when legacy counts cannot be loaded', async () => {
    const user = userEvent.setup()
    const errorSpy = vi
      .spyOn(db, 'tables', 'get')
      .mockImplementation(() => {
        throw new Error('db blocked')
      })
    render(<LegacyDataSection />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not read legacy records from browser storage. Try again.',
    )
    errorSpy.mockRestore()
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('No legacy records found in this browser.')).toBeInTheDocument()
  })
})
