# Decisions

Recorded architecture and product decisions for Mirai. Each entry lists context, options, and the chosen approach.

## D-001: Stack for the MVP

- **Context:** Empty repository. `MASTER.md` recommends React, TypeScript, Vite, Tailwind, Dexie, Zod, Zustand, Recharts, Framer Motion, date-fns, Lucide, Vitest, RTL, Playwright. `AGENT.md` says verify versions and do not install the whole stack without reason.
- **Options:** (a) Use the full proposed stack. (b) Use a smaller subset.
- **Decision:** Use React 19 + TypeScript + Vite + Tailwind CSS v4 + React Router 7 + Dexie 4 + Zod + Zustand + date-fns + Lucide. Add Recharts and Framer Motion when the Dashboard/Charts phase starts. Add Vitest + React Testing Library + fake-indexeddb for tests now; Playwright before E2E work.
- **Why:** These cover the MVP requirements. Recharts and Framer Motion are only needed once charts and animations are built, so they are added later.

## D-002: UI components instead of shadcn/ui CLI

- **Context:** `MASTER.md` suggests shadcn/ui. The CLI generates a large set of files and requires generated config.
- **Decision:** Start with a small set of accessible primitives in `src/components/ui` (Button, Input, Textarea, Select, Label, Field, Dialog, Badge, EmptyState, PageHeader). Use native `<dialog>` for modals. Revisit Radix primitives if a component needs complex focus or popover behavior.
- **Why:** Keeps the dependency set small and the components consistent with the design tokens. Avoids unused generated code.

## D-003: Local-first persistence through repositories

- **Context:** IndexedDB is the durable store. UI must not touch Dexie directly.
- **Decision:** `src/db/database.ts` holds the Dexie instance and schema. `src/db/repositories/*` own all queries and writes. Feature hooks/services call repositories. Multi-record operations use Dexie transactions. Writes are awaited before success feedback.
- **Why:** Matches the architecture in `MASTER.md` §6.3 and `AGENT.md` §7.

## D-004: Date and timestamp conventions

- **Context:** Some fields are dates (a day), others are instants (a time).
- **Decision:**
  - Instants (`createdAt`, `updatedAt`, `sentAt`, `respondedAt`, `occurredAt`, `completedAt`, `scheduledAt`): ISO 8601 UTC strings, e.g. `2026-12-26T10:15:00.000Z`.
  - Date-only fields (`applicationDate`, `followUpDate`, `dueAt`): local calendar date `YYYY-MM-DD`.
  - Display and "due today / overdue" checks use local calendar days via `date-fns`.
- **Why:** Mixing date-only and instant values causes timezone off-by-one bugs. Separate formats keep day comparisons local and unambiguous.

## D-005: History through activity events

- **Context:** Current status alone does not show history. `MASTER.md` §3.9 and `AGENT.md` §10.3 require explicit history.
- **Decision:** Meaningful changes write an `ActivityEvent` in the same transaction as the record change (e.g. `application.created`, `application.status_changed` with `metadata: { from, to }`, `outreach.sent`, `outreach.replied`, `follow_up.completed`, `interview.scheduled`). Cosmetic edits do not create events. Manual pre-Mirai activity will use explicit historical event entries, not hidden offsets.
- **Why:** Gives a complete timeline without noisy events or fake transitions.

## D-006: Deletion and referential integrity

- **Context:** IndexedDB has no foreign keys.
- **Decision:**
  - Deleting a company: blocked while related applications, contacts, or outreach exist. The user is told what blocks it. Later versions may add archival.
  - Deleting an application: its interviews are deleted with it; follow-ups and outreach that reference it are detached (reference cleared) and kept; activity events are kept as history.
  - Deleting a contact: outreach that references it is detached (contact link cleared) and kept.
  - Deleting an outreach record: its follow-ups are detached and kept.
  - All multi-record changes run in one Dexie transaction.
- **Why:** Prevents orphan records without silently destroying unrelated user data.

## D-007: Backup format

- **Context:** Backup and restore are core features.
- **Decision:** JSON backup with `format: "mirai-backup"`, `formatVersion: 1`, `schemaVersion: 1`, `exportedAt`, `appVersion`, and `data` containing every table. Import validates the file as untrusted input (size, format, version, per-record schema, references), shows a preview, and requires confirmation. Merge skips records with existing IDs and reports conflicts; replace clears and writes inside one transaction. Implemented in `src/services/backup/`; the contract is `docs/BACKUP_FORMAT.md`.
- **Why:** Versioned, validated, and never silently destructive.

## D-010: Backup import and reminder details

- **Context:** Backup and restore need clear rules for conflicts, full storage, and reminders.
- **Decision:**
  - Merge skips entries whose ID or preference key already exists and never overwrites them. A backup company whose name matches a database company with a different ID blocks merge; replace is offered instead.
  - Replace clears all tables, including preferences and activity events, in the same transaction that writes the backup. It needs a confirmation dialog.
  - Any write failure rolls back the whole import (one transaction) and reports the error. Quota errors get a specific "storage is full" message.
  - CSV files use a UTF-8 BOM, CRLF, quoted cells, and an apostrophe prefix for cells that start with `=`, `+`, `-`, `@`, tab, or CR.
  - The backup reminder uses `lastBackupAt` (14 day limit) or, when no backup was ever exported, the oldest activity event (14 day limit). It is a dismissible banner, hidden on the Backup page.
- **Why:** Keeps import behavior predictable and prevents silent data loss or overwrite.

## D-008: Theme and design tokens

- **Decision:** CSS variables in `src/styles/index.css` for light and dark palettes. Theme preference (`light` | `dark` | `system`) is stored in the `preferences` table and applied through a `data-theme` attribute on `<html>`. Tailwind v4 `@theme inline` maps tokens to utilities.
- **Why:** One source of truth for colors; no flash of wrong theme because a small inline script in `index.html` applies the saved preference before paint (localStorage cache of the preference is acceptable for appearance only).

## D-009: CSS bar charts instead of Recharts

- **Context:** `MASTER.md` lists Recharts for analytics. The dashboard heatmap and funnel already use HTML/CSS bars. The analytics charts are simple bar charts (counts over time, breakdowns, response rate per period). Recharts would add a dependency and bundle size to the main chunk, which already exceeds the 500 kB warning.
- **Options:** (a) Add Recharts and build chart components. (b) Build small CSS bar components that render data as accessible lists.
- **Decision:** Use CSS bar components in `src/components/charts` (`VerticalBarChart`, `HorizontalBarList`, `ResponseRateChart`). Each data point is a list item with a full text label, so charts work with screen readers and tooltips without an extra accessibility layer. Revisit Recharts only if a future chart (for example a multi-series line chart) is not practical with CSS.
- **Why:** No new dependency, consistent with the existing dashboard charts, full control over light and dark tokens, and small code size.

## D-011: Handmade PWA and CSS animations

- **Context:** `MASTER.md` §13 lists PWA support and subtle animations for Phase 6. D-001 left Framer Motion optional, and no PWA plugin was installed. The app has no server, no runtime external resources, and lazy-loaded route chunks that must also work offline.
- **Options:** (a) Add Framer Motion and a PWA plugin (for example `vite-plugin-pwa`). (b) Use small CSS keyframes and a hand-written service worker plus Vite's built-in build manifest. (c) Skip animations or offline support.
- **Decision:**
  - Animations are CSS keyframes in `src/styles/index.css` (`motion-page` on route content, `motion-dialog` on native dialogs and their backdrops) and are disabled by `prefers-reduced-motion: reduce`. No Framer Motion dependency.
  - `public/sw.js` is hand-written. On install it caches the app shell, the manifest, the icons, and every built JS/CSS asset listed in Vite's `manifest.json`, including lazy route chunks. Navigations use network-first with a cached `/index.html` fallback; static assets use cache-first with runtime caching. Cache lookups use `ignoreVary: true` because static servers may send `Vary: Origin`, which otherwise breaks offline navigation for cached module requests. `skipWaiting`, `clients.claim`, and old-cache cleanup are included; `CACHE_NAME` is bumped when the shell changes.
  - The service worker registers only in production builds (`src/main.tsx`); dev keeps Vite's live server.
  - `public/manifest.webmanifest` defines the standalone app and 192, 512, and maskable 512 icons; the PNG icons are generated by `scripts/generate-icons.mjs` (`npm run icons`).
  - The command palette reuses the existing `Dialog` and `Input` primitives (`src/components/shared/CommandPalette.tsx`) with `Ctrl/Cmd+K`, arrow keys, Enter, and Escape. Routes are lazy-loaded with `Suspense`, and pages accept `?new=1` and `?focus=search` for palette actions.
- **Why:** Keeps the dependency set and bundle small, gives full control over cache behavior and accessibility, and makes offline navigation work for pages that were never opened online.
