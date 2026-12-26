# Implementation Plan

Status of phases from `MASTER.md` §13. Only checked items are complete and verified.

## Phase 0: Research and Planning — done

- [x] Inspect repository (empty except docs, `.gitignore`, `LICENSE`).
- [x] Data model and relationships defined (`docs/DATA_MODEL.md`).
- [x] Architecture decisions recorded (`docs/DECISIONS.md`).
- [x] Final scope confirmation with user (MVP scope taken from `MASTER.md` §5).

## Phase 1: Foundation — done

- [x] Initialize Vite + React + TypeScript project.
- [x] Configure Tailwind CSS and design tokens.
- [x] UI primitives (`src/components/ui`).
- [x] Folder structure and routing.
- [x] Theme switching (light / dark / system).
- [x] Dexie database, schema v1 (no migrations yet; none needed for v1).
- [x] Repository layer.
- [x] App layout and navigation.
- [x] Tests for repositories (fake-indexeddb).
- [x] Visual and responsive check in a real browser (Playwright, desktop and mobile).

## Phase 2: Core Tracking — done

- [x] Application CRUD with form validation (Zod), inline company creation, delete confirmation.
- [x] Application search, filters (status, source, employment type), table and list views, mobile cards.
- [x] Application status management with activity events.
- [x] Application details page: job details, notes, timeline, status history, related records.
- [x] Outreach page: summary metrics, search, filters (company, contact, type, status, date range), CRUD form, inline response status, delete confirmation.
- [x] Contacts page: Contacts and Companies tabs, search, CRUD forms, relationship counts, company delete blocked while dependents exist.
- [x] Browser check with Playwright: desktop and mobile flows, persistence after reload, theme persistence, no horizontal overflow, no console errors.
- [x] Follow-up management page (implemented in Phase 4; outreach follow-up date is recorded).

## Phase 3: Dashboard — done

- [x] Statistics cards derived from records (definitions in `src/services/analytics/dashboardMetrics.ts`).
- [x] Activity heatmap with category switch: applications, cold emails, cold DMs, interviews.
- [x] Application funnel: Applied -> Assessment -> Interview -> Offer / Rejected, including status history.
- [x] Recent activity, upcoming follow-ups and interviews.
- [x] Quick actions: add application, add outreach, add contact, schedule follow-up.
- [x] Follow-up scheduling dialog (follow-ups can be created; full follow-up management page is Phase 4).
- [x] Analytics page (`/analytics`): date range (3, 6, or 12 months, all time); conversion cards (response, interview, offer rate) with a small-sample badge below 10 records; insights from simple rules; applications over time (weekly or monthly buckets); response rate over time; breakdowns by source, status, employment type, and company; outreach by channel with best channel; resume performance with observational caveat. Charts are CSS bars (see `DECISIONS.md` D-009).
- [x] Resume versions: add and delete from the Resume performance section; deleting detaches applications and keeps their records.
- [ ] Application deadline reminders (no deadline field in the data model yet).

## Phase 4: Workflow Management — done

- [x] Follow-up management on the Calendar page: overdue, due today, upcoming, completed groups; complete, reopen, reschedule/edit, delete, add.
- [x] Interview management: add/edit/delete, application link, type, schedule, interviewer, meeting link, preparation checklist with custom tasks, preparation notes, questions, feedback, outcome; search and filters.
- [x] Activity timeline: date groups, search, record-type filter, pagination (50 per page).
- [x] Goals: daily/weekly targets per activity type, progress from records, pause/resume, duplicate goal check, activity streak, today's counts.
- [x] Browser check with Playwright for all new pages on desktop and mobile.
- [ ] Goal completion history (snapshots over past periods) is not stored; only current-period progress and streak are shown.

## Phase 5: Data Management — done

- [x] JSON export: all tables plus format, format version, schema version, export time, and app version. Snapshot read in one transaction; predictable UTC file name.
- [x] JSON import: size limit, JSON parse, format and version checks, strict per-record validation, duplicate ID and reference checks, readable issues; preview before any change. Contract in `docs/BACKUP_FORMAT.md`.
- [x] Merge and replace modes: merge skips existing IDs and blocks on company name conflicts; replace clears all tables and requires confirmation; both run in one transaction with rollback on failure.
- [x] CSV export for applications, outreach, contacts, and interviews with UTF-8 BOM, CRLF, quoted cells, and formula-injection protection.
- [x] Backup reminder: dismissible banner after 14 days without an export, using `lastBackupAt` or the oldest activity event.
- [x] Storage error handling: quota errors get a clear message; failed import reports that nothing changed.
- [x] Round-trip tests (export -> validate -> replace/merge) and CSV/validation tests.
- [x] Browser check with Playwright: export, invalid file, merge preview, replace confirmation, CSV downloads, reminder.

Analytics metric definitions live in `src/services/analytics/analytics.ts` and are also shown on the Analytics page:

- Response rate = sent outreach with status Replied ÷ sent outreach (status other than Not Sent) × 100.
- Interview rate = applications with at least one interview record ÷ applications × 100.
- Offer rate = applications that reached Offer Received (current status or status history) ÷ applications × 100.
- All rates use records dated in the selected range and flag denominators below 10 as small samples.

## Phase 6: Polish — done

- [x] Lazy-loaded routes with `Suspense` loading state; page and dialog animations in CSS with `prefers-reduced-motion` support (`DECISIONS.md` D-011).
- [x] Command palette (`Ctrl/Cmd+K`) with page and action commands, arrow-key navigation, Enter, and Escape; `?new=1` opens creation forms, `?focus=search` focuses search.
- [x] Keyboard shortcuts, skip link to main content, focus-visible styles, and accessible dialog/tab patterns.
- [x] Responsive desktop and mobile layouts verified without horizontal overflow; empty and loading states for pages and data.
- [x] PWA: web app manifest, 192/512/maskable icons, production-only service worker registration, offline app shell, and precached lazy route chunks; backup reminder integrated in the layout.

## Phase 7: QA — done

- [x] Unit and integration tests: `npm test` (14 files, 109 tests passed), covering forms, repositories, analytics, goals, backup validation/merge/replace, CSV escaping, and palette commands.
- [x] Typecheck (`npm run typecheck`) and production build (`npm run build`) pass; build splits vendor, icon, and per-route chunks without large-chunk warnings.
- [x] Browser E2E checks with Playwright (Chromium): `npm run ui:check` (23 steps) passes all desktop, mobile, workflow, palette, theme, backup, and overflow checks.
- [x] Production preview check (`npm run preview:check`): manifest and icons load, service worker registers and controls the page, offline shell works, lazy chunks load offline, and a created record survives offline reload and navigation.
- [x] Performance check on the production build: 140 ms load, 27 resources, about 205 KB transferred.
- [x] Security and privacy review: user data remains in IndexedDB; import treats files as untrusted input with size/format/schema/reference validation; CSV cells are protected against formula injection; service worker only handles same-origin GET requests and the app makes no runtime external requests.
- [x] Browser compatibility: verified in Chromium (desktop and mobile viewports). Firefox and Safari were not tested in this environment.

## MVP acceptance criteria (`MASTER.md` §5)

1. Dashboard with derived statistics.
2. Applications: create, edit, delete, filter, search, status change.
3. Outreach records: create, edit, delete, filter, reply status.
4. Companies and contacts with relationships.
5. Follow-ups with due/overdue/upcoming states.
6. Basic analytics with documented metric definitions.
7. JSON export and import with validation and confirmation.
8. CSV export with safe escaping.
9. Responsive UI.
10. IndexedDB persistence across reloads.
