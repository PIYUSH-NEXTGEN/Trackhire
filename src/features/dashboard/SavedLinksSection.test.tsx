import { useCallback, useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '@/db/database'
import { savedLinkRepository } from '@/db/repositories/savedLinks'
import { SavedLinksSection } from '@/features/dashboard/SavedLinksSection'
import type { ISODate, SavedLink, SavedLinkKind } from '@/types/domain'

function Harness({
  kind,
  initialItems,
  today,
}: {
  kind: SavedLinkKind
  initialItems: SavedLink[]
  today: ISODate
}) {
  const [items, setItems] = useState(initialItems)
  const refresh = useCallback(async () => {
    setItems(await savedLinkRepository.list(kind))
  }, [kind])
  return <SavedLinksSection kind={kind} items={items} today={today} onChanged={refresh} />
}

beforeEach(async () => {
  await db.savedLinks.clear()
})

afterEach(async () => {
  vi.restoreAllMocks()
  await db.savedLinks.clear()
})

describe('SavedLinksSection cold DM links', () => {
  it('validates follow-up days, saves a valid link, and rejects duplicates', async () => {
    const user = userEvent.setup({ delay: null })
    render(<Harness kind="coldDm" initialItems={[]} today="2026-12-28" />)

    await user.type(
      screen.getByLabelText('Cold DM chat link'),
      'https://linkedin.com/in/alice',
    )
    await user.type(screen.getByLabelText('Follow-up days'), '0')
    await user.click(screen.getByRole('button', { name: 'Save cold dm chat link' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Follow-up days must be a whole number from 1 to 365.',
    )
    expect(await db.savedLinks.count()).toBe(0)

    await user.clear(screen.getByLabelText('Follow-up days'))
    await user.type(screen.getByLabelText('Follow-up days'), '3')
    await user.click(screen.getByRole('button', { name: 'Save cold dm chat link' }))

    expect(await screen.findByText('linkedin.com')).toBeInTheDocument()
    expect(screen.getByText(/^Follow up /)).toBeInTheDocument()
    expect(screen.getByLabelText('Cold DM chat link')).toHaveValue('')
    expect(screen.getByLabelText('Follow-up days')).toHaveValue(null)
    expect(await db.savedLinks.count()).toBe(1)

    await user.type(
      screen.getByLabelText('Cold DM chat link'),
      'https://linkedin.com/in/alice',
    )
    await user.clear(screen.getByLabelText('Follow-up days'))
    await user.type(screen.getByLabelText('Follow-up days'), '3')
    await user.click(screen.getByRole('button', { name: 'Save cold dm chat link' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('This link is already saved.')
    expect(await db.savedLinks.count()).toBe(1)
  })
})

describe('SavedLinksSection job portal links', () => {
  it('normalizes links, copies them, and reports copy failures', async () => {
    const user = userEvent.setup()
    render(<Harness kind="jobPortal" initialItems={[]} today="2026-12-28" />)

    await user.type(screen.getByLabelText('Job portal link'), 'not a link')
    await user.click(screen.getByRole('button', { name: 'Save job portal link' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Paste a full web link, such as https://linkedin.com/jobs/view/123.',
    )
    expect(await db.savedLinks.count()).toBe(0)

    await user.clear(screen.getByLabelText('Job portal link'))
    await user.type(screen.getByLabelText('Job portal link'), 'linkedin.com/jobs/view/9')
    await user.click(screen.getByRole('button', { name: 'Save job portal link' }))
    expect(await screen.findByText('linkedin.com')).toBeInTheDocument()
    const [saved] = await db.savedLinks.toArray()
    expect(saved?.url).toBe('https://linkedin.com/jobs/view/9')

    const clipboard = { writeText: vi.fn().mockResolvedValue(undefined) }
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: clipboard })
    const copyButton = screen.getByRole('button', { name: 'Copy linkedin.com link' })
    await user.click(copyButton)
    expect(clipboard.writeText).toHaveBeenCalledWith('https://linkedin.com/jobs/view/9')
    expect(await screen.findByRole('button', { name: 'Link copied' })).toBeInTheDocument()

    clipboard.writeText.mockRejectedValueOnce(new Error('blocked'))
    await user.click(copyButton)
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not copy the link.')
  })
})

describe('SavedLinksSection editing', () => {
  it('edits a job portal link URL and edits cold DM follow-up days', async () => {
    const user = userEvent.setup()
    const job: SavedLink = {
      id: 'job-edit',
      kind: 'jobPortal',
      url: 'https://jobs.example/view/1',
      createdAt: '2026-12-24T10:00:00.000Z',
      updatedAt: '2026-12-24T10:00:00.000Z',
    }
    await db.savedLinks.add(job)
    render(<Harness kind="jobPortal" initialItems={[job]} today="2026-12-28" />)

    await user.click(screen.getByRole('button', { name: 'Edit jobs.example link' }))
    const urlInput = screen.getByLabelText('Edit link URL for jobs.example')
    await user.clear(urlInput)
    await user.type(urlInput, 'https://linkedin.com/jobs/view/77')
    await user.click(screen.getByRole('button', { name: 'Save changes for jobs.example' }))

    expect(await screen.findByText('linkedin.com')).toBeInTheDocument()
    expect((await db.savedLinks.get('job-edit'))?.url).toBe(
      'https://linkedin.com/jobs/view/77',
    )
  })

  it('edits follow-up days for a cold DM link', async () => {
    const user = userEvent.setup()
    const dm: SavedLink = {
      id: 'dm-edit',
      kind: 'coldDm',
      url: 'https://chat.example/dm/1',
      followUpDays: 2,
      createdAt: '2026-12-24T10:00:00.000Z',
      updatedAt: '2026-12-24T10:00:00.000Z',
    }
    await db.savedLinks.add(dm)
    render(<Harness kind="coldDm" initialItems={[dm]} today="2026-12-28" />)

    await user.click(screen.getByRole('button', { name: 'Edit chat.example link' }))
    const daysInput = screen.getByLabelText('Edit follow-up days for chat.example')
    await user.clear(daysInput)
    await user.type(daysInput, '6')
    await user.click(screen.getByRole('button', { name: 'Save changes for chat.example' }))

    await waitFor(async () =>
      expect((await db.savedLinks.get('dm-edit'))?.followUpDays).toBe(6),
    )
    expect(await screen.findByText(/^Follow up /)).toBeInTheDocument()
  })
})

describe('SavedLinksSection follow-up and removal', () => {
  it('adds follow-up days to a cold DM link that has none', async () => {
    const user = userEvent.setup()
    const link: SavedLink = {
      id: 'dm-no-days',
      kind: 'coldDm',
      url: 'https://chat.example/dm/no-days',
      createdAt: '2026-12-24T10:00:00.000Z',
      updatedAt: '2026-12-24T10:00:00.000Z',
    }
    await db.savedLinks.add(link)
    render(<Harness kind="coldDm" initialItems={[link]} today="2026-12-28" />)

    await user.click(screen.getByRole('button', { name: 'Add follow-up days for chat.example' }))
    const input = screen.getByRole('spinbutton', {
      name: 'Follow-up days for chat.example',
    })
    await user.type(input, '0')
    await user.click(
      screen.getByRole('button', { name: 'Save follow-up days for chat.example' }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Follow-up days must be a whole number from 1 to 365.',
    )
    expect((await db.savedLinks.get(link.id))?.followUpDays).toBeUndefined()

    await user.clear(input)
    await user.type(input, '3')
    await user.click(
      screen.getByRole('button', { name: 'Save follow-up days for chat.example' }),
    )

    expect(
      await screen.findByRole('button', { name: 'Mark chat.example follow-up as done' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Add follow-up days for chat.example' }),
    ).not.toBeInTheDocument()
    expect((await db.savedLinks.get(link.id))?.followUpDays).toBe(3)
  })

  it('marks a follow-up done, toggles it back, and removes the link', async () => {
    const user = userEvent.setup()
    const link: SavedLink = {
      id: 'dm-link',
      kind: 'coldDm',
      url: 'https://chat.example/dm/1',
      followUpDays: 2,
      createdAt: '2026-12-24T10:00:00.000Z',
      updatedAt: '2026-12-24T10:00:00.000Z',
    }
    await db.savedLinks.add(link)
    render(<Harness kind="coldDm" initialItems={[link]} today="2026-12-28" />)

    expect(screen.getByText(/Follow up overdue/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Mark chat.example follow-up as done' }))
    expect(await screen.findByText('Follow-up done')).toBeInTheDocument()
    expect((await db.savedLinks.get('dm-link'))?.followUpDone).toBe(true)

    await user.click(
      screen.getByRole('button', { name: 'Mark chat.example follow-up as not done' }),
    )
    await waitFor(() => expect(screen.queryByText('Follow-up done')).not.toBeInTheDocument())
    expect((await db.savedLinks.get('dm-link'))?.followUpDone).toBeUndefined()

    await user.click(screen.getByRole('button', { name: 'Remove chat.example link' }))
    expect(await screen.findByText('No cold DM links yet. Paste a chat link above.')).toBeInTheDocument()
    expect(await db.savedLinks.count()).toBe(0)
  })
})
