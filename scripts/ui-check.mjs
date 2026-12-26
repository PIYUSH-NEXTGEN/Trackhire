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

await step('dashboard loads', async () => {
  await page.goto(BASE)
  await page.getByRole('heading', { name: 'Dashboard', level: 1 }).waitFor()
  await page.screenshot({ path: `${SHOTS}/dashboard-desktop.png`, fullPage: true })
})

await step('applications empty state', async () => {
  await page.getByRole('link', { name: 'Applications' }).click()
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

await step('outreach empty state and create records', async () => {
  await page.getByRole('link', { name: 'Outreach' }).click()
  await page.getByRole('heading', { name: 'No outreach recorded yet' }).waitFor()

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

  const summary = page.getByRole('region', { name: 'Outreach summary' })
  await summary.getByText('50%').waitFor()
  await summary.getByText('1 of 2 sent').waitFor()
  await page.getByText('Showing 2 of 2 records').waitFor()
  await page.screenshot({ path: `${SHOTS}/outreach-desktop.png`, fullPage: true })
})

await step('outreach inline response status', async () => {
  await page.locator('table').getByLabel('Response status for Cold Email at Acme Corp').selectOption('No Response')
  await page.waitForTimeout(400)
  await page.reload()
  await page.getByRole('region', { name: 'Outreach summary' }).waitFor()
  assert.equal(
    await page.locator('table').getByLabel('Response status for Cold Email at Acme Corp').inputValue(),
    'No Response',
  )
})

await step('contacts and companies', async () => {
  await page.getByRole('link', { name: 'Contacts' }).click()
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
  await page.getByRole('link', { name: 'Dashboard' }).click()
  await page.getByRole('heading', { name: 'Dashboard', level: 1 }).waitFor()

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

await step('interviews page: add with checklist, edit outcome, filter', async () => {
  await page.getByRole('link', { name: 'Interviews' }).click()
  await page.getByRole('heading', { name: 'Interviews', level: 1 }).waitFor()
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

await step('activity page: search, filter, clear', async () => {
  await page.getByRole('link', { name: 'Activity' }).click()
  await page.getByRole('heading', { name: 'Activity', level: 1 }).waitFor()
  await page.getByText('Follow-up completed: Ping recruiter about offer').waitFor()

  await page.getByLabel('Search activity').fill('Ping recruiter about offer')
  await page.getByText(/Showing \d+ of \d+ events/).waitFor()
  await page.getByText('Follow-up completed: Ping recruiter about offer').waitFor()

  await page.getByLabel('Filter by record type').selectOption('interview')
  await page.getByText('Technical interview scheduled (Round 1)').waitFor()
  assert.equal(await page.getByText('Follow-up completed: Ping recruiter about offer').count(), 0)
  await page.screenshot({ path: `${SHOTS}/activity-desktop.png`, fullPage: true })

  await page.getByRole('button', { name: 'Clear filters' }).first().click()
  await page.getByText('Follow-up completed: Ping recruiter about offer').waitFor()
})

await step('goals page: streak, add, duplicate check, pause, delete', async () => {
  await page.getByRole('link', { name: 'Goals' }).click()
  await page.getByRole('heading', { name: 'Goals', level: 1 }).waitFor()
  const streakRegion = page.getByRole('region', { name: 'Activity streak' })
  await streakRegion.getByText('1 day').waitFor()
  await page.getByRole('heading', { name: 'No goals yet' }).waitFor()

  await page.getByRole('button', { name: 'Add goal' }).first().click()
  let dialog = page.getByRole('dialog')
  await dialog.getByRole('heading', { name: 'Add goal' }).waitFor()
  await dialog.getByLabel(/^Target/).fill('1')
  await dialog.getByRole('button', { name: 'Add goal' }).click()
  await dialog.waitFor({ state: 'hidden' })
  await page.getByText('1 of 1 application today · 100%').waitFor()
  await page.getByText('Done', { exact: true }).waitFor()
  await page.screenshot({ path: `${SHOTS}/goals-desktop.png`, fullPage: true })

  // Duplicate goal is rejected in the form.
  await page.getByRole('button', { name: 'Add goal' }).first().click()
  dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Add goal' }).click()
  await dialog.getByText(/already exists/).waitFor()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await dialog.waitFor({ state: 'hidden' })

  // Pause and resume.
  await page.getByRole('button', { name: 'Pause' }).click()
  await page.getByText('Paused', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Resume' }).click()
  await page.getByText('Paused', { exact: true }).waitFor({ state: 'hidden' })

  // Add a second goal and delete it.
  await page.getByRole('button', { name: 'Add goal' }).first().click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Activity/).selectOption('cold_email')
  await dialog.getByLabel(/^Target/).fill('10')
  await dialog.getByLabel(/^Period/).selectOption('weekly')
  await dialog.getByRole('button', { name: 'Add goal' }).click()
  await dialog.waitFor({ state: 'hidden' })
  await page.getByText('Cold emails', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Delete goal: Cold emails' }).click()
  const confirm = page.getByRole('dialog')
  await confirm.getByRole('button', { name: 'Delete goal' }).click()
  await confirm.waitFor({ state: 'hidden' })
  await page.waitForTimeout(200)
  assert.equal(await page.getByText('Cold emails', { exact: true }).count(), 0)
})

await step('command palette: shortcut, search, keyboard, actions', async () => {
  await page.goto(`${BASE}/`)
  await page.getByRole('heading', { name: 'Dashboard', level: 1 }).waitFor()

  await page.keyboard.press('Control+K')
  let palette = page.getByRole('dialog', { name: 'Command palette' })
  await palette.waitFor()
  const search = palette.getByRole('combobox', { name: 'Search commands' })
  await search.waitFor()
  await search.fill('goals')
  await palette.getByRole('option', { name: /Open Goals/ }).waitFor()
  await page.screenshot({ path: `${SHOTS}/command-palette.png` })
  await search.press('Enter')
  await palette.waitFor({ state: 'hidden' })
  await page.getByRole('heading', { name: 'Goals', level: 1 }).waitFor()

  // Action command opens the page and its form dialog, then clears the query flag.
  await page.keyboard.press('Control+K')
  palette = page.getByRole('dialog', { name: 'Command palette' })
  await palette.waitFor()
  await palette.getByRole('combobox', { name: 'Search commands' }).fill('add app')
  await palette.getByRole('option', { name: /Add application/ }).waitFor()
  await palette.getByRole('combobox', { name: 'Search commands' }).press('Enter')
  const appDialog = page.getByRole('dialog', { name: 'Add application' })
  await appDialog.waitFor()
  assert.equal(new URL(page.url()).searchParams.get('new'), null)
  await appDialog.getByRole('button', { name: 'Cancel' }).click()
  await appDialog.waitFor({ state: 'hidden' })

  // Search command focuses the applications search field.
  await page.keyboard.press('Control+K')
  palette = page.getByRole('dialog', { name: 'Command palette' })
  await palette.waitFor()
  await palette.getByRole('combobox', { name: 'Search commands' }).fill('search applications')
  await palette.getByRole('option', { name: /Search applications/ }).waitFor()
  await palette.getByRole('combobox', { name: 'Search commands' }).press('Enter')
  await palette.waitFor({ state: 'hidden' })
  const appSearch = page.getByLabel('Search applications')
  await appSearch.waitFor()
  await page.waitForFunction(
    () => document.activeElement === document.getElementById('application-search'),
  )

  // The sidebar button opens the palette and Escape closes it.
  await page.getByRole('button', { name: 'Search commands' }).click()
  palette = page.getByRole('dialog', { name: 'Command palette' })
  await palette.waitFor()
  await palette.getByRole('option', { name: /Open Analytics/ }).waitFor()
  await page.keyboard.press('Escape')
  await palette.waitFor({ state: 'hidden' })

  // Arrow keys move the active option.
  await page.keyboard.press('Control+K')
  palette = page.getByRole('dialog', { name: 'Command palette' })
  await palette.waitFor()
  const combo = palette.getByRole('combobox', { name: 'Search commands' })
  await combo.fill('open')
  await combo.press('ArrowDown')
  const second = palette.getByRole('option').nth(1)
  assert.equal(await second.getAttribute('aria-selected'), 'true')
  await page.keyboard.press('Escape')
  await palette.waitFor({ state: 'hidden' })
})

await step('analytics page: rates, charts, insights, and resume versions', async () => {
  await page.getByRole('link', { name: 'Analytics' }).click()
  await page.getByRole('heading', { name: 'Analytics', level: 1 }).waitFor()

  const conversion = page.getByRole('region', { name: 'Conversion metrics' })
  await conversion.getByText('50%', { exact: true }).waitFor()
  await conversion.getByText('1 of 2 sent messages').waitFor()
  assert.equal(await conversion.getByText('1 of 1 application').count(), 2)
  assert.equal(await conversion.getByText('Small sample', { exact: true }).count(), 3)

  const insights = page.getByRole('region', { name: 'Insights' })
  await insights
    .getByText('You logged 1 application in the last 7 days, up from 0 the week before.')
    .waitFor()

  const appsChart = page.getByRole('list', { name: 'Applications over time' })
  await appsChart.waitFor()
  assert.ok((await appsChart.locator('li').count()) >= 12)
  const rateChart = page.getByRole('list', { name: 'Response rate over time' })
  await rateChart.getByText('50%').waitFor()
  await rateChart.getByText('· 1 of 2').waitFor()

  const sources = page.getByRole('region', { name: 'Applications by source' })
  await sources.getByText('LinkedIn').waitFor()
  await sources.getByText('1 · 100%').waitFor()

  const channels = page.getByRole('region', { name: 'Outreach by channel' })
  await channels.locator('table').getByRole('cell', { name: 'LinkedIn DM' }).waitFor()
  await channels.locator('table').getByRole('cell', { name: 'Cold Email' }).waitFor()
  await channels.getByText(/No channel has at least 3 sent messages/).waitFor()

  const resumeRegion = page.getByRole('region', { name: 'Resume performance' })
  await resumeRegion.locator('li').filter({ hasText: 'No resume listed' }).waitFor()
  await page.getByLabel('Add resume version').fill('Backend resume')
  await page.getByRole('button', { name: 'Add resume' }).click()
  await resumeRegion.locator('li').filter({ hasText: 'Backend resume' }).waitFor()

  // Duplicate names are rejected.
  await page.getByLabel('Add resume version').fill('backend resume')
  await page.getByRole('button', { name: 'Add resume' }).click()
  await resumeRegion.getByText('A resume version with this name already exists.').waitFor()

  // Link the resume to the application, then check the row on Analytics.
  await page.getByRole('link', { name: 'Applications', exact: true }).click()
  await page.getByRole('button', { name: 'Edit Backend Developer at Acme Corp' }).click()
  const appDialog = page.getByRole('dialog')
  await appDialog.getByLabel('Resume version').selectOption({ label: 'Backend resume' })
  await appDialog.getByRole('button', { name: 'Save changes' }).click()
  await appDialog.waitFor({ state: 'hidden' })

  await page.getByRole('link', { name: 'Analytics' }).click()
  await page.getByRole('heading', { name: 'Analytics', level: 1 }).waitFor()
  const resumeAfter = page.getByRole('region', { name: 'Resume performance' })
  const resumeRow = resumeAfter.locator('li').filter({ hasText: 'Backend resume' })
  await resumeRow.waitFor()
  const values = await resumeRow.locator('dd').allTextContents()
  assert.deepEqual(
    values.map((value) => value.trim()),
    ['1', '1', '1', '100%'],
  )
  assert.equal(await resumeAfter.getByText('No resume listed').count(), 0)
  await page.screenshot({ path: `${SHOTS}/analytics-desktop.png`, fullPage: true })

  // Delete the resume version: applications keep their records and lose the link.
  await resumeAfter.getByRole('button', { name: 'Delete resume version: Backend resume' }).click()
  const deleteDialog = page.getByRole('dialog')
  await deleteDialog.getByRole('button', { name: 'Delete resume version' }).click()
  await deleteDialog.waitFor({ state: 'hidden' })
  await resumeAfter.locator('li').filter({ hasText: 'No resume listed' }).waitFor()

  // Range change keeps the rates consistent.
  await page.getByLabel('Date range').selectOption('3m')
  await page.getByRole('region', { name: 'Conversion metrics' }).getByText('50%', { exact: true }).waitFor()
  await page.getByLabel('Date range').selectOption('all')
  await page.getByRole('region', { name: 'Conversion metrics' }).getByText('50%', { exact: true }).waitFor()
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
  for (const path of ['/', '/applications', '/outreach', '/contacts', '/interviews', '/calendar', '/analytics', '/activity', '/goals', '/settings', '/backup']) {
    await page.goto(`${BASE}${path}`)
    await page.waitForLoadState('networkidle')
    await expectNoOverflow(`desktop ${path}`)
  }
})

await step('mobile navigation and layouts', async () => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${BASE}/applications`)
  await page.getByRole('heading', { name: 'Applications', level: 1 }).waitFor()
  await page.locator('ul[class*="sm:hidden"]').getByRole('link', { name: 'Backend Developer' }).waitFor()
  await expectNoOverflow('mobile /applications')
  await page.screenshot({ path: `${SHOTS}/mobile-applications.png`, fullPage: true })

  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('dialog', { name: 'Navigation' }).waitFor()
  await page.screenshot({ path: `${SHOTS}/mobile-navigation.png` })
  await page.getByRole('link', { name: 'Outreach' }).click()
  await page.getByRole('heading', { name: 'Outreach', level: 1 }).waitFor()
  await page.getByRole('region', { name: 'Outreach summary' }).waitFor()
  await expectNoOverflow('mobile /outreach')
  await page.screenshot({ path: `${SHOTS}/mobile-outreach.png`, fullPage: true })

  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('link', { name: 'Contacts' }).click()
  await page.getByRole('heading', { name: 'Contacts', level: 1 }).waitFor()
  await expectNoOverflow('mobile /contacts')
  await page.screenshot({ path: `${SHOTS}/mobile-contacts.png`, fullPage: true })

  await page.getByRole('tab', { name: /Companies/ }).click()
  await expectNoOverflow('mobile /contacts (companies)')
  await page.screenshot({ path: `${SHOTS}/mobile-companies.png`, fullPage: true })

  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('link', { name: 'Dashboard' }).click()
  await page.getByRole('heading', { name: 'Dashboard', level: 1 }).waitFor()
  await page.getByRole('region', { name: 'Statistics' }).waitFor()
  await expectNoOverflow('mobile /')
  await page.screenshot({ path: `${SHOTS}/mobile-dashboard.png`, fullPage: true })

  for (const [path, label] of [
    ['/interviews', 'mobile /interviews'],
    ['/calendar', 'mobile /calendar'],
    ['/analytics', 'mobile /analytics'],
    ['/activity', 'mobile /activity'],
    ['/goals', 'mobile /goals'],
    ['/backup', 'mobile /backup'],
  ]) {
    await page.goto(`${BASE}${path}`)
    await page.locator('main h1').waitFor()
    await page.waitForLoadState('networkidle')
    await expectNoOverflow(label)
  }
  await page.goto(`${BASE}/calendar`)
  await page.locator('main h1').waitFor()
  await page.screenshot({ path: `${SHOTS}/mobile-calendar.png`, fullPage: true })
  await page.goto(`${BASE}/goals`)
  await page.locator('main h1').waitFor()
  await page.screenshot({ path: `${SHOTS}/mobile-goals.png`, fullPage: true })
  await page.goto(`${BASE}/analytics`)
  await page.locator('main h1').waitFor()
  await page.waitForLoadState('networkidle')
  await page.screenshot({ path: `${SHOTS}/mobile-analytics.png`, fullPage: true })
  await page.goto(`${BASE}/backup`)
  await page.locator('main h1').waitFor()
  await page.waitForLoadState('networkidle')
  await page.screenshot({ path: `${SHOTS}/mobile-backup.png`, fullPage: true })

  // Mobile header button opens the command palette.
  await page.getByRole('button', { name: 'Open command palette' }).click()
  const mobilePalette = page.getByRole('dialog', { name: 'Command palette' })
  await mobilePalette.waitFor()
  await expectNoOverflow('mobile command palette')
  await page.keyboard.press('Escape')
  await mobilePalette.waitFor({ state: 'hidden' })
})

await step('backup page: export, invalid file, merge, replace, CSV downloads, reminder', async () => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(`${BASE}/backup`)
  await page.getByRole('heading', { name: 'Backup & Restore', level: 1 }).waitFor()
  await page.getByText('No backup exported yet').waitFor()

  const readStore = (store) =>
    page.evaluate(
      (name) =>
        new Promise((resolve, reject) => {
          const req = indexedDB.open('mirai-db')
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
        const req = indexedDB.open('mirai-db')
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
  await page.goto(BASE)
  await page.getByRole('heading', { name: 'Dashboard', level: 1 }).waitFor()
  const reminder = page.getByRole('region', { name: 'Backup reminder' })
  await reminder.getByText('Your last backup export was more than 14 days ago.').waitFor()
  await page.screenshot({ path: `${SHOTS}/backup-reminder.png` })
  await reminder.getByRole('link', { name: 'Back up now' }).click()
  await page.getByRole('heading', { name: 'Backup & Restore', level: 1 }).waitFor()
  assert.equal(await reminder.count(), 0)

  // Export JSON backup and inspect the downloaded file.
  const [backupDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export JSON backup' }).click(),
  ])
  assert.match(backupDownload.suggestedFilename(), /^mirai-backup-\d{8}-\d{6}\.json$/)
  const backupText = await readFile(await backupDownload.path(), 'utf8')
  const backup = JSON.parse(backupText)
  assert.equal(backup.format, 'mirai-backup')
  assert.equal(backup.formatVersion, 1)
  assert.equal(backup.schemaVersion, 1)
  assert.equal(backup.data.companies.length, 1)
  assert.equal(backup.data.applications.length, 1)
  assert.equal(backup.data.contacts.length, 1)
  assert.equal(backup.data.outreach.length, 2)
  assert.equal(backup.data.interviews.length, 1)
  assert.equal(backup.data.followUps.length, 1)
  assert.ok(backup.data.activityEvents.length > 0)
  await page.getByText(/^Backup exported: mirai-backup-\d{8}-\d{6}\.json\.$/).waitFor()
  await page.getByText('No backup exported yet').waitFor({ state: 'hidden' })

  // The reminder is gone after a fresh export.
  await page.goto(BASE)
  await page.getByRole('heading', { name: 'Dashboard', level: 1 }).waitFor()
  await page.getByRole('region', { name: 'Backup reminder' }).waitFor({ state: 'hidden' })
  await page.goto(`${BASE}/backup`)
  await page.getByRole('heading', { name: 'Backup & Restore', level: 1 }).waitFor()

  // Invalid file is rejected before any change.
  const fileInput = page.getByLabel('Choose backup file')
  await fileInput.setInputFiles({
    name: 'not-a-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"format":"other"}'),
  })
  await page.getByText(/This file is not a Mirai backup/).waitFor()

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
    format: 'mirai-backup',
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
      goals: [],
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
      new RegExp(`^mirai-${slug}-\\d{4}-\\d{2}-\\d{2}\\.csv$`),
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
