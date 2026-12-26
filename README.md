# TrackHire

Your private, local-first job search command center.

TrackHire tracks job applications, cold outreach, companies, contacts, interviews, and follow-ups. It needs no account and no server. Your records stay in your browser (IndexedDB).

## Current status

Phases 0 to 7 are complete. The app is built and verified with automated tests and browser checks:

- React 19 + TypeScript + Vite 8 + Tailwind CSS v4.
- Routing and responsive top navigation shared with the landing page (no sidebar).
- Light, dark, and system appearance settings, persisted in IndexedDB.
- Dexie database schema version 2 and repository layer with relationship rules.
- Installable PWA with offline app shell, precached lazy route chunks, and custom icons.
- Skip link and motion that respects reduced-motion settings.
- Unit, repository, form, and metrics tests with Vitest; browser checks with Playwright.

Features:

- Landing page at `/`: animated hero with walking crowd and an Open app link to the workspace at `/dashboard`.
- Applications: create, edit, delete, search, filter, table/list views, inline status changes, details page with activity timeline and related records. Reached from the Dashboard's View applications link.
- Dashboard: overview, interviews, and contacts tabs in one page. Overview has statistics cards, activity heatmap with category switch, application funnel, recent activity, upcoming follow-ups and interviews, and quick actions (including scheduling a follow-up). The Interviews tab tracks rounds with schedules, interviewers, meeting links, preparation checklists, notes, questions, feedback, and outcomes. The Contacts tab includes Contacts and Companies with search, CRUD forms, relationship counts, and safe deletion rules.
- Calendar: follow-up management (overdue, due today, upcoming, completed) and upcoming interviews.
- Settings: light, dark, and system appearance; resume versions (add and delete; deleting keeps applications and removes the link); local data notes; and merged Backup & Restore tools. Backup & Restore includes JSON export with format and schema versions, validated JSON import with preview and merge or replace modes, CSV exports for applications, outreach, contacts, and interviews, and a backup reminder after 14 days without an export. See `docs/BACKUP_FORMAT.md`.
- Polish and offline support: lazy-loaded pages, page and dialog animations, responsive layouts, and an offline-first PWA shell that still serves lazy pages and IndexedDB records offline.

See `docs/IMPLEMENTATION_PLAN.md` for phase status and `docs/DECISIONS.md` for architecture decisions (including D-011 for the PWA and animations).

## Development

```bash
npm install
npm run dev        # start the dev server
npm run typecheck  # TypeScript checks
npm test           # unit and integration tests
npm run build      # production build to dist/
npm run preview    # serve the production build (default http://localhost:4173)
npm run ui:check   # browser checks with Playwright (needs a running dev server)
npm run preview:check  # production PWA/offline/performance check (needs npm run preview)
npm run icons      # regenerate PWA icons from scripts/generate-icons.mjs
```

`ui:check` defaults to `http://localhost:5173` and `preview:check` to `http://localhost:4173`; set `UI_CHECK_URL` or `PREVIEW_URL` to use another address. Browser checks use Playwright Chromium.

Requires Node.js 20.19+ or 22.12+.

## Documentation

- `docs/master.md` — product requirements and feature specification.
- `docs/agent.md` — engineering instructions for coding agents.
- `docs/DECISIONS.md` — architecture decisions.
- `docs/DATA_MODEL.md` — entities, relationships, deletion rules.
- `docs/BACKUP_FORMAT.md` — JSON backup contract, import rules, CSV columns.
- `docs/IMPLEMENTATION_PLAN.md` — phases and progress.

## Privacy

TrackHire keeps data in this browser only. Data is not encrypted at rest. Browser storage can be lost if site data is cleared, the browser changes, or the profile is lost. Export a JSON backup regularly from Settings to keep a safe copy. Backup files are plain JSON and are not encrypted.
