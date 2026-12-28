import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { RouteErrorPage } from '@/features/errors/RouteErrorPage'

afterEach(() => {
  vi.restoreAllMocks()
})

function BrokenPage(): never {
  throw new Error('sensitive internal detail')
}

describe('RouteErrorPage', () => {
  it('shows a safe fallback when a route crashes and does not expose the error message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: <BrokenPage />,
          errorElement: <RouteErrorPage />,
        },
      ],
      { initialEntries: ['/'] },
    )

    render(<RouterProvider router={router} />)

    expect(await screen.findByText('Something went wrong')).toBeInTheDocument()
    expect(
      screen.getByText(/Your saved links and counters are still in this browser/i),
    ).toBeInTheDocument()
    expect(screen.queryByText(/sensitive internal detail/i)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to Dashboard' })).toHaveAttribute(
      'href',
      '/dashboard',
    )
    expect(screen.getByRole('button', { name: 'Reload app' })).toBeInTheDocument()
  })
})
