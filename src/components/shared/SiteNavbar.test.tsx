import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { SiteNavbar } from '@/components/shared/SiteNavbar'
import { preferencesRepository } from '@/db/repositories/preferences'
import { useThemeStore } from '@/stores/themeStore'

beforeEach(() => {
  useThemeStore.setState({
    theme: 'light',
    resolved: 'light',
    hydrated: true,
    saveError: null,
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  document.documentElement.removeAttribute('data-theme')
})

function renderNavbar() {
  return render(
    <MemoryRouter>
      <SiteNavbar />
    </MemoryRouter>,
  )
}

describe('SiteNavbar theme save failure', () => {
  it('shows a dismissible alert and keeps the old appearance when saving fails', async () => {
    const user = userEvent.setup()
    vi.spyOn(preferencesRepository, 'set').mockRejectedValue(new Error('write failed'))
    renderNavbar()

    const toggle = screen.getByRole('switch', { name: 'Switch to dark theme' })
    expect(toggle).toHaveAttribute('aria-checked', 'false')

    await user.click(toggle)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Could not save the theme preference.')
    expect(toggle).toHaveAttribute('aria-checked', 'false')
    expect(useThemeStore.getState().theme).toBe('light')
    expect(document.documentElement.getAttribute('data-theme')).not.toBe('dark')

    await user.click(screen.getByRole('button', { name: 'Dismiss theme error' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(useThemeStore.getState().saveError).toBeNull()
  })

  it('does not show an alert when the theme saves normally', async () => {
    const user = userEvent.setup()
    vi.spyOn(preferencesRepository, 'set').mockResolvedValue(undefined)
    renderNavbar()

    await user.click(screen.getByRole('switch', { name: 'Switch to dark theme' }))

    expect(await screen.findByRole('switch', { name: 'Switch to light theme' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
