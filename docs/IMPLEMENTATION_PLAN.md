# Implementation Plan

Current status of the TrackHire app. The original phase plan in `docs/master.md` is
historical; the app now focuses on saved links, cold DM follow-ups, counters, and
backup/restore.

## Current features

- **Landing page (`/`)**: hero, theme switch, share links, and "Count Everything" tally
  for six home counters. Counts save in local storage. An "Export backup" shortcut
  downloads a JSON backup.
- **Dashboard (`/dashboard`)**: saved job portal links and Cold DM links in side-by-side
  columns, 15 links per column before a new column starts. Cold DM links support
  follow-up days, done tick, and badge states. Contact buttons open Gmail compose and
  the X profile.
- **Calendar (`/calendar`)**: month view of cold DM follow-ups grouped by date, with
  overdue/due today/upcoming states, selected-day list, Done button, and Open chat.
- **Follow-up notifications**: one browser notification per day when a cold DM
  follow-up is due. Toggle and test button in Settings → Notifications. Settings live in
  local storage.
- **Settings (`/settings`)**: follow-up notification controls and Backup & Restore.
  Local data notes were removed at the user's request.
- **Backup & Restore**:
  - JSON backup with only saved links and home counters; optional Cold DM links.
  - Plain text summary as a main export next to JSON.
  - Restore from JSON with strict validation, preview, merge (skip existing IDs and
    duplicate kind+URL links), and replace with confirmation.
  - Clear parse errors with field paths and restore errors with underlying details.
  - Backup reminder after 14 days without an export.
- **PWA and theme**: light/dark switch, installable offline app shell, lazy routes.
- **Legacy cleanup**: unused files for applications, contacts, interviews, outreach,
  analytics, CSV export, and old browser checks were removed. Legacy database tables
  remain only so existing databases can open.

## Checks

- `npm test` — unit and integration tests for saved links, calendar follow-ups,
  notifications, search counts, backup export/import/validation, text summary, and
  backup reminder.
- `npm run typecheck` — TypeScript checks.
- `npm run build` — production build.
- `npm run preview:check` — Playwright production PWA/offline check (needs
  `npm run preview` running).

## Not verified / known limits

- Browser checks were not run in this environment. The preview check was updated to the
  current Dashboard flow, but it was not executed here.
- Data is not encrypted at rest. Export files are plain JSON or text.
- Legacy tables still exist in IndexedDB but are not shown or exported.
