# TrackHire

Your private, local-first job search workspace.

TrackHire helps you save job portal links, track cold DM follow-ups in a calendar, count your job search totals, and keep a backup. It needs no account and no server. Your data stays in your browser (IndexedDB and local storage).

## Features

- **Landing page (`/`)**: animated hero and a "Count Everything" tally for jobs applied, cold DMs and emails, replies, interviews, rejections, and offers. Counts save in this browser.
- **Dashboard (`/dashboard`)**: save job portal links and cold DM links side by side. Cold DM links can have follow-up days and a done tick. Each column shows 15 links before a new column starts. Contact buttons open a Gmail draft or the X profile.
- **Calendar (`/calendar`)**: month view that shows cold DM follow-ups by date, whom to reply to, an overdue/due/upcoming state, and a Done button. Done follow-ups leave the calendar.
- **Follow-up notifications**: one browser notification on each day a cold DM follow-up is due. Turn reminders on or off and send a test notification in Settings → Notifications.
- **Settings (`/settings`)**: follow-up notification controls, Backup & Restore tools, and a Legacy data section to inspect, export, or delete records left by older TrackHire versions.
- **Backup & Restore**: export JSON backup or plain text summary, with an option to include Cold DM links. Restore from JSON with preview, merge, or replace. See `docs/BACKUP_FORMAT.md`.
- **Backup reminder**: a dismissible banner after 14 days without an export.
- **Theme**: light and dark switch in the top navigation.
- **PWA**: installable app shell with offline support; theme and storage data stay local.

## Development

```bash
npm install
npm run dev        # start the dev server
npm run typecheck  # TypeScript checks
npm test           # unit, integration, and component tests
npm run test:e2e   # Playwright browser tests (starts a dev server on port 4174)
npm run build      # production build to dist/
npm run preview    # serve the production build (default http://localhost:4173)
npm run preview:check  # production PWA/offline/performance check (needs npm run preview)
npm run icons      # regenerate PWA icons from scripts/generate-icons.mjs
```

`preview:check` uses `http://localhost:4173` by default; set `PREVIEW_URL` to use another address. It uses Playwright Chromium. Install the browser once with `npx playwright install chromium` if it is missing.

`npm run test:e2e` runs Playwright against a Vite dev server on `http://127.0.0.1:4174`. It passes `--bypass-lock` so it can start even when another Vite dev server is already running for this project. Browser tests cover the landing counters and backup export, Dashboard to Calendar follow-ups, backup export/import, notification settings, and legacy data cleanup. See `docs/IMPLEMENTATION_PLAN.md` for current verification status and known limits.

Requires Node.js ^22.13.0, ^24.0.0, or >=26.0.0 (matching `package.json` `engines`).

## CI

GitHub Actions workflows in `.github/workflows` run on pushes to `main` and pull requests:

- `ci.yml` - frontend typecheck, unit/integration/component tests, and production build on Node 22 and 24; dependency audit, registry-signature verification, lockfile consistency, Playwright frontend E2E, and production PWA checks on Node 24.
- `security-audit.yml` - weekly scheduled and manually dispatchable dependency audit, dependency-tree check, and registry-signature verification.

Actions are pinned to immutable commit SHAs and workflows use read-only repository permissions.

## Documentation

- `docs/BACKUP_FORMAT.md` — JSON backup contract, import rules, plain text summary, and reminder rules.
- `docs/DATA_MODEL.md` — current entities and storage notes.
- `docs/DECISIONS.md` — current architecture decisions.
- `docs/IMPLEMENTATION_PLAN.md` — current feature status and checks.
- `docs/master.md` — original product specification (historical; current scope is this README and the docs above).
- `docs/agent.md` — engineering instructions.

## Privacy

TrackHire keeps data in this browser only. Data is not encrypted at rest. Browser storage can be lost if site data is cleared, the browser changes, or the profile is lost. Export a backup regularly from Settings to keep a safe copy. Export files are plain text or JSON and are not encrypted.
