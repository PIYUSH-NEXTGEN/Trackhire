import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

async function downloadJson(page: Page, trigger: () => Promise<void>) {
  const [download] = await Promise.all([page.waitForEvent('download'), trigger()])
  const path = await download.path()
  if (!path) throw new Error('Download has no local path')
  const text = await readFile(path, 'utf8')
  return {
    filename: download.suggestedFilename(),
    text,
    json: JSON.parse(text) as Record<string, any>,
  }
}

async function saveLink(
  page: Page,
  options: { kind: 'job' | 'coldDm'; url: string; days?: string },
) {
  if (options.kind === 'job') {
    await page.getByRole('textbox', { name: 'Job portal link' }).fill(options.url)
    await page.getByRole('button', { name: 'Save job portal link' }).click()
  } else {
    await page.getByRole('textbox', { name: 'Cold DM chat link' }).fill(options.url)
    if (options.days !== undefined) {
      await page.getByRole('spinbutton', { name: 'Follow-up days' }).fill(options.days)
    }
    await page.getByRole('button', { name: 'Save cold dm chat link' }).click()
  }
}

test('landing counters persist and export opens settings backup export', async ({
  page,
}) => {
  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()
  await saveLink(page, { kind: 'job', url: 'https://oldjob.example/view/1' })
  await expect(page.getByText('oldjob.example')).toBeVisible()
  await saveLink(page, { kind: 'coldDm', url: 'https://olddm.example/chat/1' })
  await expect(page.getByText('olddm.example')).toBeVisible()

  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Your job tracking/i, level: 1 })).toBeVisible()

  const applied = page.getByRole('textbox', { name: 'Jobs applied' })
  await page.getByRole('button', { name: 'Increase Jobs applied by 1' }).click()
  await expect(applied).toHaveValue('1')
  await page.reload()
  await expect(page.getByRole('heading', { name: /Your job tracking/i, level: 1 })).toBeVisible()
  await expect(applied).toHaveValue('1')

  await expect(
    page.getByRole('checkbox', { name: /Include Cold DM links in exports/i }),
  ).toHaveCount(0)
  await page.getByRole('button', { name: /Export backup/i }).click()
  await expect(page).toHaveURL(/\/settings#backup-export$/)
  await expect(page.getByRole('heading', { name: 'Backup export', level: 3 })).toBeVisible()
})

test('dashboard links flow into calendar follow-ups and can be marked done', async ({ page }) => {
  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()
  await saveLink(page, { kind: 'job', url: 'https://jobs.example/view/2' })
  await expect(page.getByText('jobs.example')).toBeVisible()
  await saveLink(page, { kind: 'coldDm', url: 'https://chat.example/dm/2', days: '1' })
  await expect(page.getByText('chat.example')).toBeVisible()

  await page.getByRole('link', { name: 'Calendar', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Calendar', level: 1 })).toBeVisible()
  await expect(page.locator('[aria-label="1 cold DM follow-up"]')).toBeVisible()

  const needsNextMonth = await page.evaluate(() => {
    const now = new Date()
    const due = new Date(now)
    due.setDate(due.getDate() + 1)
    return due.getMonth() !== now.getMonth()
  })
  if (needsNextMonth) {
    await page.getByRole('button', { name: 'Next month' }).click()
  }

  await page
    .locator('button[aria-label$="1 cold DM follow-up"]')
    .click({ position: { x: 8, y: 8 } })
  await page.getByRole('link', { name: 'Open chat with chat.example' }).waitFor()
  await page.getByRole('button', { name: 'Mark chat.example follow-up as done' }).click()
  await expect(page.getByText('No cold DM follow-ups on this date.')).toBeVisible()
  await expect(page.locator('[aria-label="0 cold DM follow-ups"]')).toBeVisible()

  await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()
  await expect(page.getByText('Follow-up done')).toBeVisible()
})

test('mobile dashboard shortcuts jump to job URLs and cold DM sections', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()

  for (let index = 1; index <= 3; index++) {
    await saveLink(page, { kind: 'job', url: `https://job${index}.example/view/${index}` })
  }
  await saveLink(page, { kind: 'coldDm', url: 'https://dm.example/chat/1' })

  const shortcuts = page.getByRole('navigation', { name: 'Dashboard section shortcuts' })
  await expect(shortcuts).toBeVisible()
  const jobShortcut = shortcuts.getByRole('link', { name: /Job URLs/ })
  const coldDmShortcut = shortcuts.getByRole('link', { name: /Cold DM/ })
  const jobBox = await jobShortcut.boundingBox()
  const coldDmBox = await coldDmShortcut.boundingBox()
  expect(jobBox).not.toBeNull()
  expect(coldDmBox).not.toBeNull()
  expect(Math.abs(jobBox!.y - coldDmBox!.y)).toBeLessThan(1)
  expect(Math.abs(jobBox!.width - coldDmBox!.width)).toBeLessThan(1)

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await expect(shortcuts).toBeVisible()
  await jobShortcut.click()
  await expect(page).toHaveURL(/#job-portal-links$/)
  await expect(page.getByRole('heading', { name: 'Job portal links' })).toBeInViewport()
  await coldDmShortcut.click()
  await expect(page).toHaveURL(/#cold-dm-links$/)
  await expect(page.getByRole('heading', { name: 'Cold DM links' })).toBeInViewport()
})

test('settings backup export and replace import validate files and restore counters', async ({
  page,
}) => {
  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()
  await saveLink(page, { kind: 'job', url: 'https://exportjob.example/view/3' })
  await saveLink(page, { kind: 'coldDm', url: 'https://exportdm.example/chat/3' })
  await expect(page.getByText('exportjob.example')).toBeVisible()
  await expect(page.getByText('exportdm.example')).toBeVisible()

  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
  await expect(page.getByText('No backup exported yet')).toBeVisible()

  const jobOnly = await downloadJson(page, () =>
    page.getByRole('button', { name: /Export JSON backup/i }).click(),
  )
  expect(jobOnly.json.data.savedLinks.map((link: { kind: string }) => link.kind)).toEqual([
    'jobPortal',
  ])

  await page
    .getByRole('checkbox', { name: /Include Cold DM links in exports/i })
    .check()
  const both = await downloadJson(page, () =>
    page.getByRole('button', { name: /Export JSON backup/i }).click(),
  )
  expect(both.json.data.savedLinks.map((link: { kind: string }) => link.kind).sort()).toEqual([
    'coldDm',
    'jobPortal',
  ])

  const fileInput = page.getByLabel('Choose backup file')
  await fileInput.setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{not json'),
  })
  await expect(page.getByRole('alert')).toContainText('This file is not valid JSON.')

  const stamp = '2026-12-20T10:00:00.000Z'
  const replacement = {
    format: 'trackit-backup',
    formatVersion: 1,
    schemaVersion: 1,
    exportedAt: stamp,
    appVersion: '0.1.0',
    data: {
      savedLinks: [
        {
          id: 'new-job',
          kind: 'jobPortal',
          url: 'https://newjob.example/view/9',
          createdAt: stamp,
          updatedAt: stamp,
        },
      ],
      searchCounts: {
        applied: 9,
        outreach: 2,
        replied: 1,
        interviews: 0,
        rejected: 0,
        offers: 0,
      },
    },
  }
  await fileInput.setInputFiles({
    name: 'replace.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(replacement)),
  })
  await expect(page.getByText('Backup preview')).toBeVisible()
  await expect(page.getByText('replace.json')).toBeVisible()

  await page.getByRole('radio', { name: /Replace all data/i }).check()
  await page.getByRole('button', { name: 'Replace all data' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('replace.json')
  await dialog.getByRole('button', { name: 'Replace all data' }).click()

  await expect(
    page.getByText('Import complete: all data was replaced with 1 entry.'),
  ).toBeVisible()

  await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()
  await expect(page.getByText('newjob.example')).toBeVisible()
  await expect(page.getByText('exportjob.example')).toHaveCount(0)
  await expect(page.getByText('exportdm.example')).toHaveCount(0)

  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Your job tracking/i, level: 1 })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Jobs applied' })).toHaveValue('9')
})

test('settings notification controls toggle reminders and send a test', async ({ page }) => {
  await page.addInitScript(() => {
    const sent: Array<{ title: string; body?: string; tag?: string }> = []
    class FakeNotification {
      static permission: NotificationPermission = 'default'
      static requestPermission = async (): Promise<NotificationPermission> => {
        FakeNotification.permission = 'granted'
        return 'granted'
      }
      onclick: (() => void) | null = null
      constructor(title: string, init?: NotificationOptions) {
        sent.push({ title, body: init?.body, tag: init?.tag })
        ;(window as unknown as { __sentNotifications: typeof sent }).__sentNotifications = sent
      }
      close() {}
    }
    Object.defineProperty(window, 'Notification', {
      configurable: true,
      writable: true,
      value: FakeNotification,
    })
  })

  await page.goto('/settings')
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
  const toggle = page.getByRole('switch', { name: 'Follow-up notifications' })
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await expect(
    page.getByText('Turn reminders on to allow notifications from this browser.'),
  ).toBeVisible()

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await expect(
    page.getByText(
      'Follow-up reminders are on. You get one notification on each day a cold DM follow-up is due.',
    ),
  ).toBeVisible()
  expect(
    await page.evaluate(() => localStorage.getItem('trackit.followup-notifications.v1')),
  ).toBe('on')

  const sendTest = page.getByRole('button', { name: 'Send test notification' })
  await expect(sendTest).toBeEnabled()
  await sendTest.click()
  await expect(
    page.getByText('Test notification sent. Check your desktop or notification area.'),
  ).toBeVisible()
  const sent = await page.evaluate(
    () =>
      (window as unknown as { __sentNotifications?: Array<Record<string, string>> })
        .__sentNotifications,
  )
  expect(sent).toEqual([
    {
      title: 'Cold DM follow-ups due today',
      body: 'Reply to linkedin.com and x.com today. Open Trackit on the Calendar page to see them.',
      tag: 'trackit-followups-test',
    },
  ])

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await expect(page.getByText('Follow-up reminders are off.')).toBeVisible()
  expect(
    await page.evaluate(() => localStorage.getItem('trackit.followup-notifications.v1')),
  ).toBe('off')
})


