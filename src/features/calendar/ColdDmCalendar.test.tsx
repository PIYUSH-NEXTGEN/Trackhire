import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ColdDmCalendar } from '@/features/calendar/ColdDmCalendar'
import type { SavedLink } from '@/types/domain'

const todayLink: SavedLink = {
  id: 'dm-today',
  kind: 'coldDm',
  url: 'https://today.example/dm/1',
  followUpDays: 3,
  createdAt: '2026-12-25T12:00:00.000Z',
  updatedAt: '2026-12-25T12:00:00.000Z',
}

const overdueLink: SavedLink = {
  id: 'dm-overdue',
  kind: 'coldDm',
  url: 'https://overdue.example/dm/2',
  followUpDays: 3,
  createdAt: '2026-12-24T12:00:00.000Z',
  updatedAt: '2026-12-24T12:00:00.000Z',
}

const completedLink: SavedLink = {
  id: 'dm-done',
  kind: 'coldDm',
  url: 'https://done.example/dm/3',
  followUpDays: 3,
  followUpDone: true,
  createdAt: '2026-12-25T12:00:00.000Z',
  updatedAt: '2026-12-25T12:00:00.000Z',
}

const jobLink: SavedLink = {
  id: 'job-1',
  kind: 'jobPortal',
  url: 'https://jobs.example/view/1',
  createdAt: '2026-12-25T12:00:00.000Z',
  updatedAt: '2026-12-25T12:00:00.000Z',
}

describe('ColdDmCalendar', () => {
  it('shows follow-ups by day, navigates months, and marks a follow-up done', async () => {
    const user = userEvent.setup()
    const onToggle = vi.fn(async () => undefined)
    render(
      <ColdDmCalendar
        links={[todayLink, overdueLink, completedLink, jobLink]}
        today="2026-12-28"
        onToggleFollowUpDone={onToggle}
      />,
    )

    expect(screen.getByLabelText('2 cold DM follow-ups')).toBeInTheDocument()
    expect(screen.getByText('Monday, December 28, 2026')).toBeInTheDocument()
    expect(screen.getByText('1 to reply')).toBeInTheDocument()
    expect(screen.getByText('Due today')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open chat with today.example' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Mark today.example follow-up as done' }))
    expect(onToggle).toHaveBeenCalledWith(todayLink)

    await user.click(screen.getByRole('button', { name: /December 27, 2026/ }))
    expect(screen.getByText('Sunday, December 27, 2026')).toBeInTheDocument()
    expect(screen.getByText('Overdue')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Open chat with overdue.example' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Today' }))
    expect(screen.getByText('Monday, December 28, 2026')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next month' }))
    expect(screen.getByText('January 2027')).toBeInTheDocument()
    expect(
      screen.getByText('Select a date to see which cold DM chats to follow up on that day.'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Previous month' }))
    expect(screen.getByText('December 2026')).toBeInTheDocument()
  })

  it('shows an empty state for a day without follow-ups', async () => {
    const user = userEvent.setup()
    render(<ColdDmCalendar links={[todayLink]} today="2026-12-28" />)

    await user.click(screen.getByRole('button', { name: /December 29, 2026/ }))

    expect(screen.getByText('No cold DM follow-ups on this date.')).toBeInTheDocument()
  })
})
