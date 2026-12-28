# Decisions

Current architecture and product decisions for TrackHire.

## D-001: Stack

React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + React Router 7 + Dexie 4 + Zod +
Zustand + date-fns + Lucide. Vitest, Testing Library, jsdom, and fake-indexeddb for
unit/integration/component tests; Playwright for browser E2E tests (`npm run test:e2e`)
and the production preview check.

## D-002: Local-first storage

IndexedDB is the durable store. Repository modules in `src/db/repositories` own saved
link and preference writes. Multi-record operations use Dexie transactions. Home-page
counters live in local storage because they are independent of the saved link records.
No account, server, or network sync exists.

## D-003: Date and timestamp conventions

- Instants (`createdAt`, `updatedAt`): ISO 8601 UTC strings.
- Calendar dates (`followUpDays` results, notification dates): local `YYYY-MM-DD`.
- `followUpDays` is counted from the local date of `createdAt`.

## D-004: Backup format

JSON backups contain only `savedLinks` and `searchCounts` (format version 1, schema
version 1). Job portal links are always exported. Cold DM links are included only when
the user ticks "Include Cold DM links in exports". Older backup tables are dropped when
read. Valid URLs are normalized to the Dashboard form before strict validation and
duplicate checks. Import validates size, JSON, format/version, records, timestamps, and
duplicate IDs/links; restore re-validates the schema and mode before writes. It shows a
preview and supports merge and replace in one IndexedDB transaction. The contract is in
`docs/BACKUP_FORMAT.md`.

Merge skips links with an existing ID or the same kind+normalized URL pair. Replace
deletes current saved links and writes the backup links. Home counters are restored on
replace, or on merge only when current counters are all zero. If counters cannot be saved
to local storage, the error says the links were restored but counters were not saved. The
Landing export uses the visible counters, so a failed storage write does not export stale
values.

"Export plain text" is a main export next to JSON and downloads a readable summary of
the same data. It also updates the backup reminder. Without `lastBackupAt`, the reminder
uses the oldest valid timestamp across saved links and legacy activity events, so a
newer saved link cannot hide an older first-use date.

## D-005: Follow-ups and notifications

Cold DM follow-ups are derived from saved links, not a separate table. A done tick marks
a follow-up complete; done follow-ups leave the Calendar and are skipped by
notifications. Browser notifications are optional and off by default. When enabled, one
notification is sent per day when at least one follow-up is due today. A test
notification button is available in Settings. A failed storage write for the setting
leaves the toggle unchanged and shows an inline error.

## D-006: Theme

Theme preference (`light` | `dark` | `system`) is stored in the `preferences` table and
applied through `data-theme` on `<html>`. A small inline script in `index.html` applies a
local-storage theme cache before first paint.

## D-007: PWA and navigation

The app uses a hand-written service worker and manifest, with lazy-loaded routes and
Suspense. Pages share a top navigation bar. Animations use CSS keyframes and respect
`prefers-reduced-motion`. The service worker registers in production builds only.

## D-008: Removed features and dead code

Applications, contacts, interviews, outreach, resumes, analytics, scheduled follow-ups,
and CSV export were removed from the current app. Their unused feature files,
repositories, analytics services, CSV helpers, and outdated browser check script were
deleted. Legacy database tables from older schemas are kept so existing databases open
without data loss. They are not part of current features or normal backups, but
Settings -> Legacy data detects the tables that exist in the open database (including
`goals` in upgraded version 1 databases), reports counts, and offers a separate JSON
export and confirmed deletion.
