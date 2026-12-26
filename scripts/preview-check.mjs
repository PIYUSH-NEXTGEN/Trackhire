// Production build check: PWA manifest, service worker, offline shell, and load stats.
// Run against `npm run preview` (default http://localhost:4173).
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const BASE = process.env.PREVIEW_URL ?? 'http://localhost:4173'
const SHOTS = 'screenshots'
await mkdir(SHOTS, { recursive: true })

let failed = 0
async function step(name, fn) {
  try {
    await fn()
    console.log(`OK   ${name}`)
  } catch (error) {
    failed += 1
    const where = (error.stack ?? '')
      .split('\n')
      .find((line) => line.includes('preview-check.mjs'))
    console.log(`FAIL ${name}: ${error.message.split('\n')[0]} ${where ? `(${where.trim()})` : ''}`)
  }
}

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
const page = await context.newPage()
page.setDefaultTimeout(10000)
const errors = []
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`console: ${msg.text()}`)
})
page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))

await step('production landing page loads', async () => {
  await page.goto(BASE)
  await page.getByRole('heading', { name: /Your job tracking/i, level: 1 }).waitFor()
  await page.waitForTimeout(900)
  await page.screenshot({ path: `${SHOTS}/landing-production.png`, fullPage: true })
})

await step('production app loads and has the PWA manifest and icons', async () => {
  await page.goto(`${BASE}/dashboard`)
  await page.getByRole('heading', { name: 'Dashboard', level: 1 }).waitFor()
  const href = await page.locator('link[rel="manifest"]').getAttribute('href')
  assert.equal(href, '/manifest.webmanifest')
  const response = await page.request.get(`${BASE}/manifest.webmanifest`)
  assert.equal(response.status(), 200)
  const manifest = await response.json()
  assert.equal(manifest.name, 'TrackHire — Job Search Tracker')
  assert.equal(manifest.display, 'standalone')
  for (const icon of manifest.icons) {
    const iconResponse = await page.request.get(`${BASE}${icon.src}`)
    assert.equal(iconResponse.status(), 200, `icon ${icon.src}`)
  }
})

await step('service worker registers, controls the page, and caches the shell', async () => {
  const ready = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    return Boolean(registration.active)
  })
  assert.equal(ready, true)
  await page.reload()
  await page.getByRole('heading', { name: 'Dashboard', level: 1 }).waitFor()
  const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker.controller))
  assert.equal(controlled, true)
  const cached = await page.evaluate(async () => {
    const names = await caches.keys()
    const cache = await caches.open(names[0])
    const keys = await cache.keys()
    return { names, count: keys.length, hasManifest: keys.some((r) => r.url.endsWith('/manifest.webmanifest')) }
  })
  assert.ok(cached.names.length > 0)
  assert.ok(cached.hasManifest)
  assert.ok(cached.count > 5, `expected cached assets, got ${cached.count}`)
})

await step('create a record, go offline, reload, and navigate lazy pages', async () => {
  await page.getByRole('button', { name: 'Add application' }).first().click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Company/).selectOption({ label: '+ New company…' })
  await dialog.getByLabel(/^New company name/).fill('Offline Co')
  await dialog.getByLabel(/^Position/).fill('Offline Role')
  await dialog.getByRole('button', { name: 'Add application' }).click()
  await dialog.waitFor({ state: 'hidden' })

  await context.setOffline(true)
  await page.reload()
  await page.getByRole('heading', { name: 'Dashboard', level: 1 }).waitFor()

  await page.getByRole('link', { name: 'View applications' }).click()
  await page.getByRole('heading', { name: 'Applications', level: 1 }).waitFor()
  await page.locator('table').getByRole('link', { name: 'Offline Role', exact: true }).waitFor()

  // These pages were never opened online, so this proves lazy chunks are precached.
  await page.getByRole('link', { name: 'Settings' }).click()
  await page.getByRole('heading', { name: 'Settings', level: 1 }).waitFor()
  await page.getByRole('heading', { name: 'Backup & Restore', level: 2 }).waitFor()

  await page.getByRole('link', { name: 'Calendar' }).click()
  await page.getByRole('heading', { name: 'Calendar', level: 1 }).waitFor()
  await context.setOffline(false)
})

await step('production load performance', async () => {
  const freshContext = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const freshPage = await freshContext.newPage()
  await freshPage.goto(`${BASE}/dashboard`, { waitUntil: 'load' })
  await freshPage.getByRole('heading', { name: 'Dashboard', level: 1 }).waitFor()
  const metrics = await freshPage.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0]
    const resources = performance.getEntriesByType('resource')
    const transferBytes = resources.reduce((sum, item) => sum + (item.transferSize || 0), 0)
    return {
      domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd),
      loadMs: Math.round(nav.loadEventEnd),
      resourceCount: resources.length,
      transferKb: Math.round(transferBytes / 1024),
    }
  })
  console.log(`     production load: ${JSON.stringify(metrics)}`)
  assert.ok(metrics.loadMs < 5000, `load took ${metrics.loadMs} ms`)
  await freshContext.close()
})

await browser.close()

const offlineErrors = errors.filter((error) => !/ERR_INTERNET_DISCONNECTED/.test(error))
if (errors.length > 0) {
  console.log('\nBrowser errors:')
  for (const error of errors) console.log(` - ${error}`)
  if (offlineErrors.length !== errors.length) {
    console.log(` (${errors.length - offlineErrors.length} of these happened during the offline test)`)
  }
}
console.log(
  `\nResult: ${failed === 0 && offlineErrors.length === 0 ? 'PASS' : 'FAIL'} (${failed} failed steps, ${errors.length} browser errors)`,
)
process.exit(failed === 0 && offlineErrors.length === 0 ? 0 : 1)
