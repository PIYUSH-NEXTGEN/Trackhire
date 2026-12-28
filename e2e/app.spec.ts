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

test('landing counters persist and landing backup respects the Cold DM checkbox', async ({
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

  const jobOnly = await downloadJson(page, () =>
    page.getByRole('button', { name: /Export backup/i }).click(),
  )
  expect(jobOnly.filename).toMatch(/^trackhire-backup-.*\.json$/)
  expect(jobOnly.json.data.savedLinks.map((link: { kind: string }) => link.kind)).toEqual([
    'jobPortal',
  ])

  await page
    .getByRole('checkbox', { name: /Include Cold DM links in exports/i })
    .check()
  const both = await downloadJson(page, () =>
    page.getByRole('button', { name: /Export backup/i }).click(),
  )
  expect(both.json.data.savedLinks.map((link: { kind: string }) => link.kind).sort()).toEqual([
    'coldDm',
    'jobPortal',
  ])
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
    format: 'trackhire-backup',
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
    await page.evaluate(() => localStorage.getItem('trackhire.followup-notifications.v1')),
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
      body: 'Reply to linkedin.com and x.com today. Open TrackHire on the Calendar page to see them.',
      tag: 'trackhire-followups-test',
    },
  ])

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await expect(page.getByText('Follow-up reminders are off.')).toBeVisible()
  expect(
    await page.evaluate(() => localStorage.getItem('trackhire.followup-notifications.v1')),
  ).toBe('off')
})

test('legacy records from an old database are counted, exported, and deleted', async ({ page }) => {
  await page.goto('/manifest.webmanifest')
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('trackhire-db', 1)
      request.onupgradeneeded = () => {
        const db = request.result
        db.createObjectStore('companies', { keyPath: 'id' })
        db.createObjectStore('applications', { keyPath: 'id' })
        db.createObjectStore('contacts', { keyPath: 'id' })
        db.createObjectStore('outreach', { keyPath: 'id' })
        db.createObjectStore('interviews', { keyPath: 'id' })
        db.createObjectStore('followUps', { keyPath: 'id' })
        db.createObjectStore('activityEvents', { keyPath: 'id' })
        db.createObjectStore('resumeVersions', { keyPath: 'id' })
        db.createObjectStore('goals', { keyPath: 'id' })
        db.createObjectStore('preferences', { keyPath: 'key' })
      }
      request.onsuccess = () => {
        const db = request.result
        const tx = db.transaction(['companies', 'goals'], 'readwrite')
        tx.objectStore('companies').add({ id: 'legacy-company', name: 'Legacy Co' })
        tx.objectStore('goals').add({ id: 'legacy-goal', activityType: 'applied', period: 'day' })
        tx.oncomplete = () => {
          db.close()
          resolve()
        }
        tx.onerror = () => reject(tx.error)
      }
      request.onerror = () => reject(request.error)
    })
  })

  await page.goto('/settings')
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Legacy data', level: 2 })).toBeVisible()
  await expect(page.getByText('Companies')).toBeVisible()
  await expect(page.getByText('Goals')).toBeVisible()

  const exported = await downloadJson(page, () =>
    page.getByRole('button', { name: 'Export legacy data' }).click(),
  )
  expect(exported.filename).toMatch(/^trackhire-legacy-.*\.json$/)
  expect(exported.json.format).toBe('trackhire-legacy-export')
  expect(exported.json.data.companies).toEqual([{ id: 'legacy-company', name: 'Legacy Co' }])
  expect(exported.json.data.goals).toEqual([
    { id: 'legacy-goal', activityType: 'applied', period: 'day' },
  ])

  await page.getByRole('button', { name: 'Delete legacy data' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('2 legacy records')
  await dialog.getByRole('button', { name: 'Delete legacy data' }).click()

  await expect(page.getByText('Legacy data was deleted from this browser.')).toBeVisible()
  await expect(page.getByText('No legacy records found in this browser.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Export legacy data' })).toBeDisabled()
})
