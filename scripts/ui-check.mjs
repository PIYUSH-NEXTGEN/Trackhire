import { chromium } from '@playwright/test'
import { mkdir, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const BASE = process.env.UI_CHECK_URL ?? 'http://localhost:5173'
const SHOTS = 'screenshots'
await mkdir(SHOTS, { recursive: true })

let failed = 0
async function step(name, fn) {
  try {
    await fn()
    console.log(`OK   ${name}`)
  } catch (error) {
    failed += 1
    console.log(`FAIL ${name}: ${error.message.split('\n')[0]}`)
  }
}

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
const page = await context.newPage()
page.setDefaultTimeout(8000)
const errors = []
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`console: ${msg.text()}`)
})
page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))

const vis = (locator) => locator.filter({ visible: true })

async function expectNoOverflow(label) {
  const result = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  assert.ok(
    result.scrollWidth <= result.innerWidth + 1,
    `${label} overflows horizontally: ${result.scrollWidth} > ${result.innerWidth}`,
  )
}

await step('landing page loads and opens the workspace', async () => {
  await page.goto(BASE)
  await page.getByRole('heading', { name: /Your job tracking/i, level: 1 }).waitFor()
  await page.waitForTimeout(900)
  await page.screenshot({ path: `${SHOTS}/landing-desktop.png`, fullPage: true })
  await expectNoOverflow('landing /')

  await page.getByRole('switch', { name: 'Switch to dark theme' }).click()
  await page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'dark')
  await page.getByRole('switch', { name: 'Switch to light theme' }).waitFor()
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${SHOTS}/landing-dark.png`, fullPage: true })
  await page.getByRole('switch', { name: 'Switch to light theme' }).click()
  await page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'light')

  await page.getByRole('link', { name: 'Start tracking' }).click()
  await page.getByRole('heading', { name: 'Dashboard', level: 1 }).waitFor()
})

await step('dashboard loads without a sidebar or command palette', async () => {
  await page.goto(`${BASE}/dashboard`)
  await page.getByRole('heading', { name: 'Dashboard', level: 1 }).waitFor()
  await page.getByRole('navigation', { name: 'Main navigation' }).waitFor()
  assert.equal(await page.getByRole('complementary', { name: 'Sidebar' }).count(), 0)
  await page.keyboard.press('Control+K')
  await page.waitForTimeout(150)
  assert.equal(await page.getByRole('dialog', { name: 'Command palette' }).count(), 0)
  assert.equal(await page.getByRole('button', { name: 'Search commands' }).count(), 0)
  await page.screenshot({ path: `${SHOTS}/dashboard-desktop.png`, fullPage: true })
})

await step('applications empty state', async () => {
  await page.getByRole('link', { name: 'View applications' }).click()
  await page.getByRole('heading', { name: 'No applications yet' }).waitFor()
})

await step('create application with new company', async () => {
  await page.getByRole('button', { name: 'Add application' }).first().click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('heading', { name: 'Add application' }).waitFor()
  await dialog.getByLabel(/^Company/).selectOption({ label: '+ New company…' })
  await dialog.getByLabel(/^New company name/).fill('Acme Corp')
  await dialog.getByLabel(/^Position/).fill('Backend Developer')
  await dialog.getByLabel(/^Source/).fill('LinkedIn')
  await dialog.getByRole('button', { name: 'Add application' }).click()
  await dialog.waitFor({ state: 'hidden' })
  await page.locator('table').getByRole('link', { name: 'Backend Developer', exact: true }).waitFor()
  await page.getByText('Showing 1 of 1 application').waitFor()
  await page.screenshot({ path: `${SHOTS}/applications-desktop.png`, fullPage: true })
})

await step('create second application for existing company', async () => {
  await page.getByRole('button', { name: 'Add application' }).first().click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Company/).selectOption({ label: 'Acme Corp' })
  await dialog.getByLabel(/^Position/).fill('Frontend Developer')
  await dialog.getByRole('button', { name: 'Add application' }).click()
  await dialog.waitFor({ state: 'hidden' })
  await page.getByText('Showing 2 of 2 applications').waitFor()
})

await step('search and clear filters', async () => {
  await page.getByLabel('Search applications').fill('Backend')
  await page.getByText('Showing 1 of 2 applications').waitFor()
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await page.getByText('Showing 2 of 2 applications').waitFor()
})

await step('inline status change and persistence after reload', async () => {
  await page.locator('table').getByLabel('Status for Backend Developer').selectOption('Interview Scheduled')
  await page.waitForTimeout(400)
  await page.reload()
  await page.locator('table').getByLabel('Status for Backend Developer').waitFor()
  assert.equal(
    await page.locator('table').getByLabel('Status for Backend Developer').inputValue(),
    'Interview Scheduled',
  )
})

await step('application details timeline', async () => {
  await page.locator('table').getByRole('link', { name: 'Backend Developer', exact: true }).click()
  await page.getByRole('heading', { name: 'Backend Developer', level: 1 }).waitFor()
  await page.getByText('Status changed from Applied to Interview Scheduled').waitFor()
  await page.screenshot({ path: `${SHOTS}/application-detail-desktop.png`, fullPage: true })
  await page.getByLabel('Application status').selectOption('Offer Received')
  await page.getByText('Status changed from Interview Scheduled to Offer Received').waitFor()
  await page.getByRole('link', { name: 'Back to applications' }).click()
})

await step('edit application', async () => {
  await page.getByRole('button', { name: 'Edit Frontend Developer at Acme Corp' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Location').fill('Berlin')
  await dialog.getByRole('button', { name: 'Save changes' }).click()
  await dialog.waitFor({ state: 'hidden' })
  await page.locator('table').getByRole('link', { name: 'Frontend Developer', exact: true }).click()
  await page.getByText('Berlin').waitFor()
  await page.getByRole('link', { name: 'Back to applications' }).click()
})

await step('delete application with confirmation', async () => {
  await page.getByRole('button', { name: 'Delete Frontend Developer at Acme Corp' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Delete application' }).click()
  await dialog.waitFor({ state: 'hidden' })
  await page.getByText('Showing 1 of 1 application').waitFor()
})

await step('outreach records via dashboard quick action', async () => {
  await page.getByRole('link', { name: 'Dashboard' }).click()
  await page.getByRole('heading', { name: 'Dashboard', level: 1 }).waitFor()
  await page.getByRole('region', { name: 'Statistics' }).waitFor()

  await page.getByRole('button', { name: 'Add outreach' }).first().click()
  let dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Company/).selectOption({ label: 'Acme Corp' })
  await dialog.getByLabel('Subject').fill('Quick question about the role')
  await dialog.getByRole('button', { name: 'Add outreach' }).click()
  await dialog.waitFor({ state: 'hidden' })

  await page.getByRole('button', { name: 'Add outreach' }).first().click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Company/).selectOption({ label: 'Acme Corp' })
  await dialog.getByLabel('Outreach type').selectOption('LinkedIn DM')
  await dialog.getByLabel('Response status').selectOption('Replied')
  await dialog.getByRole('button', { name: 'Add outreach' }).click()
  await dialog.waitFor({ state: 'hidden' })
})

await step('contacts and companies on the dashboard', async () => {
  await page.getByRole('tab', { name: 'Contacts', exact: true }).click()
  await page.getByRole('heading', { name: 'Contacts', level: 2, exact: true }).waitFor()
  await page.getByRole('heading', { name: 'No contacts yet' }).waitFor()
  await page.getByRole('button', { name: 'Add contact' }).first().click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Full name').fill('Jane Doe')
  await dialog.getByLabel('Designation').fill('Recruiter')
  await dialog.getByLabel(/^Company/).selectOption({ label: 'Acme Corp' })
  await dialog.getByLabel('Email').fill('jane@example.com')
  await dialog.getByRole('button', { name: 'Add contact' }).click()
  await dialog.waitFor({ state: 'hidden' })
  await page.locator('table').getByText('jane@example.com').waitFor()
  await page.screenshot({ path: `${SHOTS}/contacts-desktop.png`, fullPage: true })

  await page.getByRole('tab', { name: /Companies/ }).click()
  await page.locator('table').getByRole('cell', { name: 'Acme Corp', exact: true }).waitFor()
  await page.screenshot({ path: `${SHOTS}/companies-desktop.png`, fullPage: true })

  await page.locator('table').getByRole('button', { name: 'Delete Acme Corp' }).click()
  const confirm = page.getByRole('dialog')
  await confirm.getByRole('button', { name: 'Delete company' }).click()
  await confirm.getByText(/Cannot delete "Acme Corp"/).waitFor()
  await confirm.getByRole('button', { name: 'Cancel' }).click()
  await confirm.waitFor({ state: 'hidden' })
})

await step('dashboard shows stats, heatmap, funnel, and upcoming tasks', async () => {
  await page.getByRole('tab', { name: 'Overview', exact: true }).click()
  await page.getByRole('region', { name: 'Statistics' }).waitFor()

  const statsRegion = page.getByRole('region', { name: 'Statistics' })
  const stats = await statsRegion.locator(':scope > div').evaluateAll((elements) =>
    Object.fromEntries(
      elements.map((element) => {
        const paragraphs = element.querySelectorAll('p')
        return [paragraphs[0].textContent.trim(), paragraphs[1].textContent.trim()]
      }),
    ),
  )
  assert.deepEqual(stats, {
    'Total applications': '1',
    'Active applications': '0',
    'Cold emails': '1',
    'Cold DMs': '1',
    'Total outreach': '2',
    Responses: '1',
    Interviews: '0',
    Offers: '1',
    Rejections: '0',
    'Pending follow-ups': '0',
  })

  await page.getByRole('img', { name: /^Activity heatmap: 1 application in the last 12 months/ }).waitFor()
  await page.getByRole('button', { name: 'Cold DMs', exact: true }).click()
  await page.getByText('1 cold dm in the last 12 months').waitFor()
  await page.getByRole('button', { name: 'Applications', exact: true }).click()
  await page.getByText('1 application in the last 12 months').waitFor()

  const funnel = page.getByRole('region', { name: 'Application funnel' }).or(page.locator('section', { hasText: 'Application funnel' })).first()
  await funnel.getByText('Shares are of all 1 application.').waitFor()
  await funnel.getByText('Offer').waitFor()

  await page.getByText('Status changed from Interview Scheduled to Offer Received').waitFor()
  await page.getByText('No pending follow-ups.').waitFor()
  await page.getByText('No upcoming interviews.').waitFor()

  // Quick action: schedule a follow-up due today.
  await page.getByRole('button', { name: 'Schedule follow-up' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('heading', { name: 'Schedule follow-up' }).waitFor()
  await dialog.getByLabel(/^Title/).fill('Ping recruiter about offer')
  await dialog.getByRole('button', { name: 'Schedule follow-up' }).click()
  await dialog.waitFor({ state: 'hidden' })
  await page.getByText('Ping recruiter about offer', { exact: true }).waitFor()
  await page.getByText('Today', { exact: true }).waitFor()
  const statAfter = await statsRegion.locator(':scope > div').evaluateAll((elements) =>
    Object.fromEntries(
      elements.map((element) => {
        const paragraphs = element.querySelectorAll('p')
        return [paragraphs[0].textContent.trim(), paragraphs[1].textContent.trim()]
      }),
    ),
  )
  assert.equal(statAfter['Pending follow-ups'], '1')
  await page.getByText('Follow-up scheduled: Ping recruiter about offer').waitFor()
  await page.screenshot({ path: `${SHOTS}/dashboard-desktop.png`, fullPage: true })
})

await step('interviews on the dashboard: add with checklist, edit outcome, filter', async () => {
  await page.getByRole('tab', { name: 'Interviews', exact: true }).click()
  await page.getByRole('heading', { name: 'Interviews', level: 2, exact: true }).waitFor()
  await page.getByRole('heading', { name: 'No interviews yet' }).waitFor()

  await page.getByRole('button', { name: 'Add interview' }).first().click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('heading', { name: 'Add interview' }).waitFor()
  await dialog.getByLabel(/^Application/).selectOption({ index: 1 })
  await dialog.getByLabel(/^Scheduled date and time/).fill('2026-12-28T14:30')
  await dialog.getByLabel(/^Interviewer/).fill('Jane Doe')
  await dialog.getByLabel(/^Meeting URL/).fill('meet.example.com/abc')
  await dialog.getByLabel('Research company', { exact: true }).check()
  await dialog.getByLabel('New preparation task').fill('Practice system design')
  await dialog.getByRole('button', { name: 'Add', exact: true }).click()
  await dialog.getByLabel('Practice system design', { exact: true }).check()
  await dialog.getByLabel(/^Outcome/).fill('Waiting')
  await dialog.getByRole('button', { name: 'Add interview' }).click()
  await dialog.waitFor({ state: 'hidden' })

  await page.locator('table').getByText('Round 1').waitFor()
  await page.locator('table').getByText('2/6 done').waitFor()

  await page.locator('table').getByRole('button', { name: 'Edit Round 1 interview' }).click()
  const editDialog = page.getByRole('dialog')
  await editDialog.getByRole('heading', { name: 'Edit interview' }).waitFor()
  await editDialog.getByLabel(/^Outcome/).fill('Passed')
  await editDialog.getByRole('button', { name: 'Save changes' }).click()
  await editDialog.waitFor({ state: 'hidden' })
  await page.locator('table').getByRole('cell', { name: 'Passed' }).waitFor()
  await page.screenshot({ path: `${SHOTS}/interviews-desktop.png`, fullPage: true })

  await page.getByLabel('Filter by time').selectOption('Past')
  await page.getByRole('heading', { name: 'No interviews match your filters' }).waitFor()
  await page.getByRole('button', { name: 'Clear filters' }).first().click()
  await page.locator('table').getByText('Round 1').waitFor()
})

await step('calendar page: complete, reopen, edit, add, and delete follow-ups', async () => {
  await page.getByRole('link', { name: 'Calendar' }).click()
  await page.getByRole('heading', { name: 'Calendar', level: 1 }).waitFor()
  await page.getByText('Ping recruiter about offer', { exact: true }).waitFor()

  await page.getByRole('button', { name: 'Complete' }).first().click()
  await page.getByRole('button', { name: 'Reopen' }).waitFor()
  await page.getByRole('button', { name: 'Reopen' }).click()
  await page.getByRole('button', { name: 'Complete' }).first().waitFor()

  await page.getByRole('button', { name: 'Edit follow-up: Ping recruiter about offer' }).click()
  const editDialog = page.getByRole('dialog')
  await editDialog.getByRole('heading', { name: 'Edit follow-up' }).waitFor()
  await editDialog.getByLabel(/^Title/).fill('Ping recruiter again')
  await editDialog.getByRole('button', { name: 'Save changes' }).click()
  await editDialog.waitFor({ state: 'hidden' })
  await page.getByText('Ping recruiter again', { exact: true }).waitFor()

  await page.getByRole('button', { name: 'Schedule follow-up' }).first().click()
  const addDialog = page.getByRole('dialog')
  await addDialog.getByRole('heading', { name: 'Schedule follow-up' }).waitFor()
  await addDialog.getByLabel(/^Title/).fill('Check application status')
  await addDialog.getByRole('button', { name: 'Schedule follow-up' }).click()
  await addDialog.waitFor({ state: 'hidden' })
  await page.getByText('Check application status', { exact: true }).waitFor()

  await page.getByText('Round 1 · Technical').waitFor()
  await page.screenshot({ path: `${SHOTS}/calendar-desktop.png`, fullPage: true })

  await page.getByRole('button', { name: 'Delete follow-up: Check application status' }).click()
  const confirm = page.getByRole('dialog')
  await confirm.getByRole('button', { name: 'Delete follow-up' }).click()
  await confirm.waitFor({ state: 'hidden' })
  await page.waitForTimeout(200)
  assert.equal(await page.getByText('Check application status', { exact: true }).count(), 0)
})

await step('settings page: resume versions', async () => {
  await page.getByRole('link', { name: 'Settings' }).click()
  await page.getByRole('heading', { name: 'Settings', level: 1 }).waitFor()

  const resumeRegion = page.getByRole('region', { name: 'Resume versions' })
  await resumeRegion.getByText('No resume versions yet. Add one below.').waitFor()
  await page.getByLabel('Add resume version').fill('Backend resume')
  await page.getByRole('button', { name: 'Add resume' }).click()
  await resumeRegion.locator('li').filter({ hasText: 'Backend resume' }).waitFor()

  // Duplicate names are rejected.
  await page.getByLabel('Add resume version').fill('backend resume')
  await page.getByRole('button', { name: 'Add resume' }).click()
  await resumeRegion.getByText('A resume version with this name already exists.').waitFor()

  // Link the resume to the application.
  await page.goto(`${BASE}/applications`)
  await page.getByRole('button', { name: 'Edit Backend Developer at Acme Corp' }).click()
  const appDialog = page.getByRole('dialog')
  await appDialog.getByLabel('Resume version').selectOption({ label: 'Backend resume' })
  await appDialog.getByRole('button', { name: 'Save changes' }).click()
  await appDialog.waitFor({ state: 'hidden' })

  await page.getByRole('link', { name: 'Settings' }).click()
  await page.getByRole('heading', { name: 'Settings', level: 1 }).waitFor()
  const resumeAfter = page.getByRole('region', { name: 'Resume versions' })
  const resumeRow = resumeAfter.locator('li').filter({ hasText: 'Backend resume' })
  await resumeRow.waitFor()
  await page.screenshot({ path: `${SHOTS}/settings-desktop.png`, fullPage: true })

  // Delete the resume version: applications keep their records and lose the link.
  await resumeAfter.getByRole('button', { name: 'Delete resume version: Backend resume' }).click()
  const deleteDialog = page.getByRole('dialog')
  await deleteDialog.getByRole('button', { name: 'Delete resume version' }).click()
  await deleteDialog.waitFor({ state: 'hidden' })
  await resumeAfter.getByText('No resume versions yet. Add one below.').waitFor()
})

await step('theme switching persists across reload', async () => {
  await page.getByRole('link', { name: 'Settings' }).click()
  await page.getByRole('radio', { name: 'Dark' }).click()
  await page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'dark')
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${SHOTS}/settings-dark.png`, fullPage: true })
  await page.reload()
  await page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'dark')
  await page.getByRole('radio', { name: 'Light' }).click()
  await page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'light')
})

await step('desktop pages have no horizontal overflow', async () => {
  for (const path of [
    '/',
    '/dashboard',
    '/dashboard?tab=interviews',
    '/dashboard?tab=contacts',
    '/applications',
    '/calendar',
    '/settings',
  ]) {
    await page.goto(`${BASE}${path}`)
    await page.waitForLoadState('networkidle')
    await expectNoOverflow(`desktop ${path}`)
  }
})

await step('mobile navigation and layouts', async () => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE)
  await page.getByRole('heading', { name: /Your job tracking/i, level: 1 }).waitFor()
  await page.waitForLoadState('networkidle')
  await expectNoOverflow('mobile landing /')
  await page.screenshot({ path: `${SHOTS}/mobile-landing.png`, fullPage: true })

  await page.goto(`${BASE}/applications`)
  await page.getByRole('heading', { name: 'Applications', level: 1 }).waitFor()
  await page.locator('ul[class*="sm:hidden"]').getByRole('link', { name: 'Backend Developer' }).waitFor()
  await expectNoOverflow('mobile /applications')
  await page.screenshot({ path: `${SHOTS}/mobile-applications.png`, fullPage: true })

  // The shared top navbar replaces the old sidebar and mobile drawer.
  assert.equal(await page.getByRole('button', { name: 'Open navigation' }).count(), 0)
  await page.getByRole('link', { name: 'Dashboard' }).click()
  await page.getByRole('heading', { name: 'Dashboard', level: 1 }).waitFor()
  await page.getByRole('tab', { name: 'Contacts', exact: true }).click()
  await page.getByRole('heading', { name: 'Contacts', level: 2, exact: true }).waitFor()
  await page.locator('ul[class*="sm:hidden"]').getByText('Jane Doe').waitFor()
  await expectNoOverflow('mobile /dashboard?tab=contacts')
  await page.screenshot({ path: `${SHOTS}/mobile-contacts.png`, fullPage: true })

  await page.getByRole('tab', { name: /Companies/ }).click()
  await page.locator('ul[class*="sm:hidden"]').getByText('Acme Corp').waitFor()
  await expectNoOverflow('mobile /dashboard?tab=contacts (companies)')
  await page.screenshot({ path: `${SHOTS}/mobile-companies.png`, fullPage: true })

  await page.getByRole('tab', { name: 'Overview', exact: true }).click()
  await page.getByRole('region', { name: 'Statistics' }).waitFor()
  await expectNoOverflow('mobile /dashboard')
  await page.screenshot({ path: `${SHOTS}/mobile-dashboard.png`, fullPage: true })

  for (const [path, label] of [
    ['/dashboard?tab=interviews', 'mobile /dashboard?tab=interviews'],
    ['/calendar', 'mobile /calendar'],
    ['/settings', 'mobile /settings'],
  ]) {
    await page.goto(`${BASE}${path}`)
    await page.locator('main h1').waitFor()
    await page.waitForLoadState('networkidle')
    await expectNoOverflow(label)
  }
  await page.goto(`${BASE}/dashboard?tab=interviews`)
  await page.getByRole('heading', { name: 'Interviews', level: 2, exact: true }).waitFor()
  await page.screenshot({ path: `${SHOTS}/mobile-interviews.png`, fullPage: true })
  await page.goto(`${BASE}/calendar`)
  await page.locator('main h1').waitFor()
  await page.screenshot({ path: `${SHOTS}/mobile-calendar.png`, fullPage: true })
  await page.goto(`${BASE}/settings`)
  await page.locator('main h1').waitFor()
  await page.waitForLoadState('networkidle')
  await page.screenshot({ path: `${SHOTS}/mobile-settings.png`, fullPage: true })
})

await step('settings backup: export, invalid file, merge, replace, CSV downloads, reminder', async () => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(`${BASE}/settings`)
  await page.getByRole('heading', { name: 'Settings', level: 1 }).waitFor()
  await page.getByRole('heading', { name: 'Backup & Restore', level: 2 }).waitFor()
  await page.getByText('No backup exported yet').waitFor()

  const readStore = (store) =>
    page.evaluate(
      (name) =>
        new Promise((resolve, reject) => {
          const req = indexedDB.open('trackhire-db')
          req.onerror = () => reject(req.error)
          req.onsuccess = () => {
            const database = req.result
            const tx = database.transaction(name, 'readonly')
            const all = tx.objectStore(name).getAll()
            all.onsuccess = () => {
              database.close()
              resolve(all.result)
            }
            all.onerror = () => {
              database.close()
              reject(all.error)
            }
          }
        }),
      store,
    )

  // Simulate an old backup date, then check the reminder on the Dashboard.
  await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open('trackhire-db')
        req.onerror = () => reject(req.error)
        req.onsuccess = () => {
          const database = req.result
          const tx = database.transaction('preferences', 'readwrite')
          tx.objectStore('preferences').put({
            key: 'lastBackupAt',
            value: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString(),
          })
          tx.oncomplete = () => {
            database.close()
            resolve()
          }
          tx.onerror = () => {
            database.close()
            reject(tx.error)
          }
        }
      }),
  )
  await page.goto(`${BASE}/dashboard`)
  await page.getByRole('heading', { name: 'Dashboard', level: 1 }).waitFor()
  const reminder = page.getByRole('region', { name: 'Backup reminder' })
  await reminder.getByText('Your last backup export was more than 14 days ago.').waitFor()
  await page.screenshot({ path: `${SHOTS}/backup-reminder.png` })
  await reminder.getByRole('link', { name: 'Back up now' }).click()
  await page.getByRole('heading', { name: 'Settings', level: 1 }).waitFor()
  await page.getByRole('heading', { name: 'Backup & Restore', level: 2 }).waitFor()
  assert.equal(await reminder.count(), 0)

  // Export JSON backup and inspect the downloaded file.
  const [backupDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export JSON backup' }).click(),
  ])
  assert.match(backupDownload.suggestedFilename(), /^trackhire-backup-\d{8}-\d{6}\.json$/)
  const backupText = await readFile(await backupDownload.path(), 'utf8')
  const backup = JSON.parse(backupText)
  assert.equal(backup.format, 'trackhire-backup')
  assert.equal(backup.formatVersion, 1)
  assert.equal(backup.schemaVersion, 1)
  assert.equal(backup.data.companies.length, 1)
  assert.equal(backup.data.applications.length, 1)
  assert.equal(backup.data.contacts.length, 1)
  assert.equal(backup.data.outreach.length, 2)
  assert.equal(backup.data.interviews.length, 1)
  assert.equal(backup.data.followUps.length, 1)
  assert.ok(backup.data.activityEvents.length > 0)
  await page.getByText(/^Backup exported: trackhire-backup-\d{8}-\d{6}\.json\.$/).waitFor()
  await page.getByText('No backup exported yet').waitFor({ state: 'hidden' })

  // The reminder is gone after a fresh export.
  await page.goto(`${BASE}/dashboard`)
  await page.getByRole('heading', { name: 'Dashboard', level: 1 }).waitFor()
  await page.getByRole('region', { name: 'Backup reminder' }).waitFor({ state: 'hidden' })
  await page.goto(`${BASE}/settings`)
  await page.getByRole('heading', { name: 'Settings', level: 1 }).waitFor()
  await page.getByRole('heading', { name: 'Backup & Restore', level: 2 }).waitFor()

  // Invalid file is rejected before any change.
  const fileInput = page.getByLabel('Choose backup file')
  await fileInput.setInputFiles({
    name: 'not-a-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"format":"other"}'),
  })
  await page.getByText(/This file is not a TrackHire backup/).waitFor()

  // Preview and merge the same backup: nothing new, all entries skipped.
  await fileInput.setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(backupText),
  })
  await page.getByRole('heading', { name: 'Backup preview' }).waitFor()
  await page.getByText(/0 new entries will be added/).waitFor()
  await page.getByRole('button', { name: 'Merge backup' }).click()
  await page.getByText(/Import complete: 0 entries added/).waitFor()

  // Merge a backup with new records.
  const nowStamp = new Date().toISOString()
  const mergeCompanyId = crypto.randomUUID()
  const mergeApplicationId = crypto.randomUUID()
  const mergeBackup = {
    format: 'trackhire-backup',
    formatVersion: 1,
    schemaVersion: 1,
    exportedAt: nowStamp,
    appVersion: '0.1.0',
    data: {
      companies: [{ id: mergeCompanyId, name: 'Merge Test Co', createdAt: nowStamp, updatedAt: nowStamp }],
      applications: [
        {
          id: mergeApplicationId,
          companyId: mergeCompanyId,
          position: 'Merged Role',
          applicationDate: '2026-12-26',
          status: 'Applied',
          createdAt: nowStamp,
          updatedAt: nowStamp,
        },
      ],
      contacts: [],
      outreach: [],
      interviews: [],
      followUps: [],
      resumeVersions: [],
      activityEvents: [],
      preferences: [{ key: 'customTestPref', value: 'kept' }],
    },
  }
  await fileInput.setInputFiles({
    name: 'merge-new.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(mergeBackup)),
  })
  await page.getByText(/3 new entries will be added/).waitFor()
  await page.screenshot({ path: `${SHOTS}/backup-preview.png`, fullPage: true })
  await page.getByRole('button', { name: 'Merge backup' }).click()
  await page.getByText('Import complete: 3 entries added, 0 skipped.').waitFor()
  const merged = await readStore('applications')
  assert.ok(merged.some((item) => item.position === 'Merged Role'))

  // Replace with the original backup: the merged records are removed again.
  await fileInput.setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(backupText),
  })
  await page.getByRole('heading', { name: 'Backup preview' }).waitFor()
  await page.getByRole('radio', { name: /Replace all data/ }).check()
  await page
    .getByText(/All current records, activity events, and preferences in this browser will be deleted/)
    .waitFor()
  await page.getByRole('button', { name: 'Replace all data' }).click()
  const replaceDialog = page.getByRole('dialog')
  await replaceDialog.getByRole('heading', { name: 'Replace all data?' }).waitFor()
  await replaceDialog.getByRole('button', { name: 'Replace all data' }).click()
  await replaceDialog.waitFor({ state: 'hidden' })
  await page.getByText(/Import complete: all data was replaced with \d+ entries?\./).waitFor()
  const replaced = await readStore('applications')
  assert.equal(replaced.length, 1)
  assert.equal(replaced[0].position, 'Backend Developer')
  assert.equal((await readStore('preferences')).some((item) => item.key === 'customTestPref'), false)

  // CSV downloads.
  for (const [label, slug] of [
    ['Applications', 'applications'],
    ['Outreach', 'outreach'],
    ['Contacts', 'contacts'],
    ['Interviews', 'interviews'],
  ]) {
    const [csvDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: `Export ${label} CSV` }).click(),
    ])
    assert.match(
      csvDownload.suggestedFilename(),
      new RegExp(`^trackhire-${slug}-\\d{4}-\\d{2}-\\d{2}\\.csv$`),
    )
    const csvText = await readFile(await csvDownload.path(), 'utf8')
    assert.ok(csvText.startsWith('\uFEFF'))
    assert.ok(csvText.includes('"'))
  }
  await page.getByRole('status').filter({ hasText: /\.csv exported \(/ }).waitFor()
})

await browser.close()

if (errors.length > 0) {
  console.log('\nBrowser errors:')
  for (const error of errors) console.log(` - ${error}`)
}
console.log(
  `\nResult: ${failed === 0 && errors.length === 0 ? 'PASS' : 'FAIL'} (${failed} failed steps, ${errors.length} browser errors)`,
)
process.exit(failed === 0 && errors.length === 0 ? 0 : 1)
