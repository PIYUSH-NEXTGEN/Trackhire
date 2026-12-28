import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { useThemeStore } from '@/stores/themeStore'

const { openMock } = vi.hoisted(() => ({ openMock: vi.fn() }))

vi.mock('@/db/database', () => ({
  db: { open: openMock },
}))

import { App, DB_OPEN_TIMEOUT_MS } from '@/App'

beforeEach(() => {
  openMock.mockReset()
  vi.spyOn(useThemeStore.getState(), 'init').mockResolvedValue(undefined)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('App database startup', () => {
  it('shows a clear storage error when the database cannot open', async () => {
    openMock.mockRejectedValue(new Error('storage blocked'))
    render(<App />)

    expect(await screen.findByText('Browser storage is unavailable')).toBeInTheDocument()
    expect(
      screen.getByText(/could not open its local database.*Allow site storage for this page/i),
    ).toBeInTheDocument()
  })

  it('stops waiting and explains what to do when opening the database hangs', () => {
    vi.useFakeTimers()
    openMock.mockReturnValue(new Promise(() => undefined))
    render(<App />)

    expect(screen.getByRole('status')).toHaveTextContent('Opening your workspace…')

    act(() => {
      vi.advanceTimersByTime(DB_OPEN_TIMEOUT_MS)
    })

    expect(screen.getByText('Browser storage is unavailable')).toBeInTheDocument()
    expect(
      screen.getByText(/took too long to open its local database.*Close other TrackHire tabs/i),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})
