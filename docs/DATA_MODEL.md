# Data Model

Storage: IndexedDB via Dexie (`trackhire-db`, schema version 3) plus local storage for
the home counters. All IDs are UUID strings (`crypto.randomUUID()`).
Timestamps (`createdAt`, `updatedAt`) are ISO 8601 UTC instant strings. Date-only values
use local `YYYY-MM-DD`.

## Current entities

### savedLinks

Dashboard quick-save links. Job portal links and Cold DM links live here.

| Field | Type | Notes |
|---|---|---|
| id | string | primary key |
| kind | `jobPortal` \| `coldDm` | section on the Dashboard |
| url | string | normalized http/https link, up to 1000 characters |
| followUpDays | number? | cold DM links only; whole number 1..365 |
| followUpDone | boolean? | cold DM links only; true after the follow-up is marked done |
| createdAt, updatedAt | string | ISO instants |

Indexes: `kind`, `createdAt`.

Rules:

- Links are unique by `kind` + normalized `url` (enforced by the repository, including
  comparison against older stored URLs).
- A Cold DM follow-up date is derived from `createdAt` + `followUpDays` in local time.
- Done follow-ups are skipped by the Calendar and by follow-up notifications.
- Deleting a link removes only that link.

### preferences

Key-value table for workspace preferences.

| Field | Type | Notes |
|---|---|---|
| key | string | primary key |
| value | unknown | JSON-serializable |

Known keys: `theme` (`light` \| `dark` \| `system`) and `lastBackupAt` (ISO instant).

## Other browser storage

- `trackhire.search-tally.v1` (local storage): home-page counters `applied`, `outreach`,
  `replied`, `interviews`, `rejected`, `offers`. Whole numbers from 0 to 999999. Visible
  counters stay in memory and remain exportable if saving to local storage fails; other
  tabs apply `storage` events. Concurrent writes from two tabs can still overwrite each
  other.
- `trackhire-theme` (local storage): cached theme for first paint only; IndexedDB holds
  the saved theme preference.
- `trackhire.followup-notifications.v1` (local storage): `'on'` or `'off'`; default off.
  Failed writes leave the Settings toggle unchanged and show an inline error.
- `trackhire.followup-notified.v1` (local storage): local date (`YYYY-MM-DD`) of the
  last follow-up notification sent, to enforce one per day. Failed writes are reported so
  the reminder can try again later.

## Legacy tables

Database schema versions 1 and 2 created tables for an older app version: `companies`,
`applications`, `contacts`, `outreach`, `interviews`, `followUps`, `activityEvents`,
`resumeVersions`, and `goals`. Schema version 3 keeps most of these stores so existing
databases can open without migration, but no longer declares `goals`. Upgraded
version 1 databases therefore retain a `goals` store that a fresh version 3 database
does not have. Current features do not use these tables, except `activityEvents` as a
fallback date source for the backup reminder.

Settings -> Legacy data checks which legacy tables actually exist in the open database
before counting, exporting, or clearing them, so both fresh and upgraded databases work.
The section exports `trackhire-legacy-YYYYMMDD-HHmmss.json` in UTC with format
`trackhire-legacy-export` (version 1), including an empty array for tables that do not
exist. This file is separate from normal backups and cannot be restored by TrackHire.
Users can also delete legacy records after a confirmation; existing tables remain and
are emptied. Normal backups never include legacy tables.

## Relationships

There are no foreign keys between current entities. Saved links and preferences are
independent. Older backups with related records are accepted; TrackHire drops the old
tables and restores only counters and saved links. See `docs/BACKUP_FORMAT.md`.
