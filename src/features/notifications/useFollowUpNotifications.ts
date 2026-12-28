import { useEffect } from 'react'
import { checkAndNotifyDueFollowUps } from '@/lib/followUpNotifications'

/** Checks for cold DM follow-ups due today when the app opens and while it stays open. */
export function useFollowUpNotifications(): void {
  useEffect(() => {
    const run = () => {
      void checkAndNotifyDueFollowUps()
    }

    run()
    const timer = window.setInterval(run, 60_000)
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') run()
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [])
}
