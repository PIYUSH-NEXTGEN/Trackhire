# Implementation Plan

Current status of the Trackit app. The original phase plan in `docs/master.md` is
historical; the app now focuses on saved links, cold DM follow-ups, counters, and
backup/restore.

## Current features

- **Landing page (`/`)**: hero, theme switch, share links, and "Count Everything" tally
  for six home counters. Counts save in local storage, stay exportable if saving fails,
  and sync across tabs through `storage` events. An "Export backup" shortcut opens the
  Backup export section in Settings.
- **Dashboard (`/dashboard`)**: saved job portal links and Cold DM links in side-by-side
  columns, 15 links per column before a new column starts. Cold DM links support
  follow-up days, done tick, and badge states. Contact buttons open Gmail compose and
  the X profile. Below desktop widths, sticky quick links jump to Job URLs or Cold DM
  with live counts.
- **Calendar (`/calendar`)**: month view of cold DM follow-ups grouped by date, with
  overdue/due today/upcoming states, selected-day list, Done button, and Open chat.
- **Follow-up notifications**: one browser notification per day when a cold DM
  follow-up is due. Toggle and test button in Settings -> Notifications. Settings live in
  local storage; a failed write leaves the toggle unchanged and shows an inline error.
- **Settings (`/settings`)**: follow-up notification controls and Backup & Restore.
- **Backup & Restore**:
  - JSON backup with only saved links and home counters; optional Cold DM links.
  - Plain text summary as a main export next to JSON.
  - Restore from JSON with strict validation of records, timestamps, and URLs, preview,
    merge (skip existing IDs and duplicate kind+normalized URL links), and replace with
    confirmation. Valid URLs in older backups are normalized before checking.
  - Clear parse errors with field paths and restore errors with underlying details.
  - Backup reminder after 14 days without an export. The fallback date is the oldest
    valid timestamp from saved links and legacy activity events.
- **PWA and theme**: light/dark switch (with a visible alert if saving the theme fails),
  installable offline app shell, lazy routes.
- **Removed legacy features**: unused files for applications, contacts, interviews,
  outreach, analytics, CSV export, legacy data export/management, and old browser checks
  were removed. Legacy database tables remain only so existing databases can open
  without data loss.

## Checks

Run from the repository root:

- `npm test` - Vitest unit, integration, and component tests. Current suite: 25 test
  files, 144 tests, covering date/format/id/storage helpers, preferences, theme store,
  backup store, backup schema/export/import/reminder, follow-up notifications and hook,
  saved links, calendar, landing counters/export, Settings, and navigation/reminder
  components.
- `npm run test:e2e` - Playwright Chromium browser tests against a Vite dev server on
  `http://127.0.0.1:4174` (needs `npx playwright install chromium` once). Current suite:
  5 tests covering landing counter persistence and export opening Settings, Dashboard to
  Calendar follow-up completion, mobile Dashboard section shortcuts, backup
  export/invalid upload/merge preview/replace import with counter restore, and
  notification settings with a stubbed Notification API.
  The web server uses `--bypass-lock` so Vite 8 does not refuse to start while another
  dev server for this project is running.
- `npm run typecheck` - TypeScript checks (`tsc -b`).
- `npm run build` - production build to `dist/`.
- `npm run preview:check` - Playwright production PWA/offline/performance check (needs
  `npm run preview` running, default `http://localhost:4173`; set `PREVIEW_URL` to
  override).

Latest verification on 2026-12-28:

| Check | Result |
|---|---|
| `npm test` | Passed: 25 files, 144 tests |
| `npm run test:e2e` | Passed: 5 tests |
| `npm run typecheck` | Passed |
| `npm run build` | Passed |
| `npm run preview:check` | Not rerun after the latest Settings changes |

The repository has no lint, formatting, or coverage scripts configured; none were added.
GitHub Actions workflows in `.github/workflows` run `ci.yml` on pushes to `main`, pull
requests, and manual dispatch (frontend tests on Node 22/24, dependency and supply-chain
checks, Playwright frontend E2E, build, and production PWA check) and `security-audit.yml` weekly and
manually (dependency tree, `npm audit`, and registry-signature verification). Actions
are pinned to immutable commit SHAs and workflows use read-only repository permissions.

## Not verified / known limits

- Coverage percentage was not measured and no coverage threshold is enforced. Tests
  deliberately target critical behavior and failure paths rather than a percentage.
- E2E runs Chromium desktop only. Mobile viewport flows, other browser engines, and
  real OS-level notification delivery were not exercised; the notification E2E test
  stubs `Notification` to keep permission and delivery deterministic. The actual browser
  permission prompt and desktop notification should be checked manually.
- `preview:check` verifies production loading, PWA installation assets, service-worker
  caching, offline reload/navigation, and load timings, but not every offline
  interaction.
- Data is not encrypted at rest. Export files are plain JSON or text.
- Legacy tables still exist in IndexedDB when created by older versions, so existing
  databases continue to open without migration. They are not exposed in the app or
  included in backups.
