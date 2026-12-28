import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { checkAndNotifyDueFollowUps } from '@/lib/followUpNotifications'

vi.mock('@/lib/followUpNotifications', () => ({
  checkAndNotifyDueFollowUps: vi.fn(async () => false),
}))

import { useFollowUpNotifications } from '@/features/notifications/useFollowUpNotifications'

const mockedCheck = vi.mocked(checkAndNotifyDueFollowUps)

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    value: state,
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  mockedCheck.mockClear()
  setVisibility('visible')
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useFollowUpNotifications', () => {
  it('runs when the app opens, every minute, and when the page becomes visible', () => {
    const { unmount } = renderHook(() => useFollowUpNotifications())
    expect(mockedCheck).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(60_000)
    expect(mockedCheck).toHaveBeenCalledTimes(2)

    setVisibility('hidden')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(mockedCheck).toHaveBeenCalledTimes(2)

    setVisibility('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(mockedCheck).toHaveBeenCalledTimes(3)

    unmount()
    vi.advanceTimersByTime(180_000)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(mockedCheck).toHaveBeenCalledTimes(3)
  })

  it('keeps checking on later runs after an unexpected failure', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mockedCheck.mockRejectedValueOnce(new Error('unexpected failure'))
    const { unmount } = renderHook(() => useFollowUpNotifications())

    await vi.waitFor(() => expect(errorSpy).toHaveBeenCalled())

    vi.advanceTimersByTime(60_000)
    expect(mockedCheck).toHaveBeenCalledTimes(2)
    unmount()
    errorSpy.mockRestore()
  })
})
