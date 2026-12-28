import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { db } from '@/db/database'
import { SettingsPage } from '@/features/settings/SettingsPage'

function fakeNotification(permission: NotificationPermission, requestResult: NotificationPermission) {
  const sent: Array<{ title: string; body?: string; tag?: string }> = []
  const requestPermission = vi.fn(async () => {
    FakeNotification.permission = requestResult
    return requestResult
  })
  class FakeNotification {
    static permission = permission
    static requestPermission = requestPermission
    onclick: (() => void) | null = null
    constructor(title: string, init?: NotificationOptions) {
      sent.push({ title, body: init?.body, tag: init?.tag })
    }
    close() {}
  }
  vi.stubGlobal('Notification', FakeNotification)
  return { sent, requestPermission }
}

beforeEach(async () => {
  await db.savedLinks.clear()
  localStorage.clear()
})

afterEach(async () => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  await db.savedLinks.clear()
  localStorage.clear()
})

function renderSettings() {
  return render(
    <MemoryRouter initialEntries={['/settings']}>
      <SettingsPage />
    </MemoryRouter>,
  )
}

describe('SettingsPage notifications', () => {
  it('renders settings sections and turns reminders on, sends a test, and turns them off', async () => {
    const user = userEvent.setup()
    const { sent, requestPermission } = fakeNotification('default', 'granted')
    renderSettings()

    expect(screen.getByRole('link', { name: 'Notifications' })).toHaveAttribute(
      'href',
      '#notifications',
    )
    expect(screen.getByRole('heading', { name: 'Backup & Restore' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Legacy data' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Legacy data' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Export' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Restore' })).not.toBeInTheDocument()
    expect(
      screen.getByText('Turn reminders on to allow notifications from this browser.'),
    ).toBeInTheDocument()

    const toggle = screen.getByRole('switch')
    expect(toggle).toHaveAttribute('aria-checked', 'false')
    await user.click(toggle)

    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'true'))
    expect(requestPermission).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem('trackit.followup-notifications.v1')).toBe('on')
    expect(
      screen.getByText(
        'Follow-up reminders are on. You get one notification on each day a cold DM follow-up is due.',
      ),
    ).toBeInTheDocument()

    const sendTest = screen.getByRole('button', { name: 'Send test notification' })
    await waitFor(() => expect(sendTest).toBeEnabled())
    await user.click(sendTest)
    expect(
      await screen.findByText('Test notification sent. Check your desktop or notification area.'),
    ).toBeInTheDocument()
    expect(sent).toEqual([
      {
        title: 'Cold DM follow-ups due today',
        body: 'Reply to linkedin.com and x.com today. Open Trackit on the Calendar page to see them.',
        tag: 'trackit-followups-test',
      },
    ])

    await user.click(toggle)
    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'false'))
    expect(localStorage.getItem('trackit.followup-notifications.v1')).toBe('off')
    expect(screen.getByText('Follow-up reminders are off.')).toBeInTheDocument()
  })

  it('explains blocked notifications and does not send a test', async () => {
    const user = userEvent.setup()
    const { sent, requestPermission } = fakeNotification('denied', 'denied')
    renderSettings()

    expect(
      screen.getByText(
        'Notifications are blocked for this site. Allow them in your browser settings to use reminders.',
      ),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Send test notification' }))

    expect(
      await screen.findByText('The browser did not allow notifications, so no test was sent.'),
    ).toBeInTheDocument()
    expect(requestPermission).toHaveBeenCalledTimes(1)
    expect(sent).toHaveLength(0)
  })

  it('keeps reminders off and reports an error when browser storage rejects the setting', async () => {
    const user = userEvent.setup()
    fakeNotification('default', 'granted')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'QuotaExceededError')
    })
    renderSettings()

    const toggle = screen.getByRole('switch')
    await user.click(toggle)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not save notification settings in this browser.',
    )
    expect(toggle).toHaveAttribute('aria-checked', 'false')
    expect(localStorage.getItem('trackit.followup-notifications.v1')).toBeNull()
  })

  it('keeps reminders on when turning them off cannot be saved', async () => {
    const user = userEvent.setup()
    fakeNotification('granted', 'granted')
    localStorage.setItem('trackit.followup-notifications.v1', 'on')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'QuotaExceededError')
    })
    renderSettings()

    const toggle = screen.getByRole('switch')
    expect(toggle).toHaveAttribute('aria-checked', 'true')
    await user.click(toggle)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not save notification settings in this browser.',
    )
    expect(toggle).toHaveAttribute('aria-checked', 'true')
    expect(localStorage.getItem('trackit.followup-notifications.v1')).toBe('on')
  })
})
