import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { SearchCounterSection } from '@/features/landing/SearchCounterSection'
import { SEARCH_COUNTS_STORAGE_KEY } from '@/features/landing/searchCounts'

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: false })),
  )
  localStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
})

function LocationDisplay() {
  const location = useLocation()
  return <div data-testid="location">{location.pathname}{location.hash}</div>
}

function renderSection() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route
          path="/"
          element={<SearchCounterSection themeStyle={{}} isDark={false} />}
        />
        <Route path="/settings" element={<LocationDisplay />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('SearchCounterSection backup export', () => {
  it('opens the settings backup export section', async () => {
    const user = userEvent.setup()
    renderSection()

    expect(
      screen.queryByRole('checkbox', { name: /Include Cold DM links in exports/i }),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Export backup/i }))

    expect(await screen.findByTestId('location')).toHaveTextContent('/settings#backup-export')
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
