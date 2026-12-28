# Backup Format

Contract for TrackHire backup and restore. The code is in `src/services/backup/`.

## Export scope

Exports contain only two things:

- `searchCounts`: the home-page counters.
- `savedLinks`: job portal links always, and Cold DM links only when the user ticks
  "Include Cold DM links in exports".

Other records from older app versions are not exported in normal backups. Settings →
Legacy data offers a separate JSON export for those tables if an existing database still
contains them; that file is not a TrackHire backup and cannot be imported.

## JSON backup file

- Encoding: UTF-8 JSON. Maximum file size: 25 MB.
- File name: `trackhire-backup-YYYYMMDD-HHmmss.json` in UTC (for example
  `trackhire-backup-20261226-101500.json`). The browser saves the file.
- Export reads saved links in one read transaction. Links are sorted by `id`.
- The file is not encrypted. Anyone with the file can read it.

```json
{
  "format": "trackhire-backup",
  "formatVersion": 1,
  "schemaVersion": 1,
  "exportedAt": "2026-12-26T10:15:00.000Z",
  "appVersion": "0.1.0",
  "data": {
    "savedLinks": [
      {
        "id": "link-1",
        "kind": "jobPortal",
        "url": "https://jobs.example/view/42",
        "createdAt": "2026-12-20T10:00:00.000Z",
        "updatedAt": "2026-12-20T10:00:00.000Z"
      },
      {
        "id": "link-2",
        "kind": "coldDm",
        "url": "https://chat.example/dm/7",
        "followUpDays": 3,
        "followUpDone": true,
        "createdAt": "2026-12-20T10:00:00.000Z",
        "updatedAt": "2026-12-20T10:00:00.000Z"
      }
    ],
    "searchCounts": {
      "applied": 7,
      "outreach": 11,
      "replied": 4,
      "interviews": 2,
      "rejected": 3,
      "offers": 1
    }
  }
}
```

### Header fields

| Field | Required | Meaning |
|---|---|---|
| format | yes | Always `"trackhire-backup"`. Other values are rejected. |
| formatVersion | yes | `1`. A higher or lower value is rejected as unsupported. |
| schemaVersion | yes | `1`. A higher value is rejected with "update TrackHire" guidance. |
| exportedAt | yes | ISO 8601 UTC instant of the export. |
| appVersion | yes | App version string that wrote the file. |
| data | yes | Object with `savedLinks` and `searchCounts`. Unknown keys are rejected. |

Older backups may contain extra tables (`companies`, `contacts`, `outreach`,
`interviews`, `resumeVersions`, `activityEvents`, `preferences`, `applications`,
`goals`, `followUps`). TrackHire drops those keys while reading and restores only the
saved links and counters. If `searchCounts` is missing, it defaults to zero.

### Record rules

Validation is strict (`zod` strict objects): unknown fields are rejected. Optional fields
may be omitted. Timestamps are real ISO 8601 UTC instants (`YYYY-MM-DDTHH:mm:ss(.sss)Z`);
impossible calendar dates and invalid clock times such as `24:00` are rejected. IDs are
non-empty strings, unique within `savedLinks`. Valid saved-link URLs are normalized with
the same rules as Dashboard links before schema and duplicate checks, so older backups
with unnormalized URLs are still accepted and cannot create duplicate links.

`searchCounts` fields `applied`, `outreach`, `replied`, `interviews`, `rejected`, and
`offers` are whole numbers from `0` to `999999`. Counters live in browser local storage
(`trackhire.search-tally.v1`); the JSON backup captures them.

| Field | Required | Rules |
|---|---|---|
| id | yes | Non-empty string, unique in `savedLinks`. |
| kind | yes | `jobPortal` or `coldDm`. |
| url | yes | `http` or `https` link, up to 1000 characters; normalized before checking. |
| followUpDays | no | Cold DM links only. Whole number 1 to 365. |
| followUpDone | no | Cold DM links only. Boolean. |
| createdAt, updatedAt | yes | ISO 8601 UTC instants. |

### Integrity rules

After record validation, TrackHire checks the backup as one unit:

- No duplicate `id` in `savedLinks`.
- No duplicate link for the same `kind` + `url` pair.

### Validation order and error codes

`parseBackupText` runs these steps and returns one of these codes on failure. Nothing
touches the database during validation.

1. Size check -> `TOO_LARGE`.
2. JSON parse -> `INVALID_JSON`.
3. Format identifier -> `NOT_A_BACKUP`.
4. Format version and schema version -> `UNSUPPORTED_VERSION` or `NEWER_SCHEMA`.
5. Saved-link URL normalization, then record schema -> `INVALID_DATA`, with field paths.
6. Integrity rules -> `INVALID_REFERENCES`, with duplicate details (after normalization).

At most 20 issues are shown; the rest are counted.

## Import behavior

The page shows a preview before any change:

- export time, app version, format and schema version;
- number of saved links in the backup and, in merge mode, how many already exist;
- number of new links and skipped links;
- home counters from the backup.

Modes:

- **Merge with current data** (default): adds saved links that are not in this browser
  yet. A link is skipped when its ID exists, or when the same kind and URL already
  exist under another ID. Existing links are not changed. Home counters are filled from
  the backup only when this browser's counters are all zero; non-zero counters are kept.
- **Replace all data**: deletes all saved links and replaces them with the backup links.
  Home counters are restored from the backup. A confirmation dialog is required. Saved
  links and counters that are not in the backup are lost. Cold DM links in the browser
  are also deleted unless the backup includes them.

Restore re-validates the full backup schema and import mode before any write; an invalid
object cannot bypass parsing checks. All database writes run in one read-write IndexedDB
transaction. If a write fails (for example because storage is full), the transaction rolls
back and the database is unchanged. If the links are restored but saving home counters to
local storage fails, an error says that the links were restored and the counters were not
saved; the user can add the counters manually.

The UI shows parse errors with field paths or duplicate details, and restore failures
with the underlying error text. The preview stays open so the user can retry.

## Plain text summary

"Export plain text" is a main export next to JSON. It downloads
`trackhire-summary-YYYY-MM-DD.txt` (local date) with:

- export date;
- home counters in plain lines;
- job portal links: host, full link, saved date;
- Cold DM links (only when "Include Cold DM links in exports" is ticked): host, full
  link, saved date, follow-up days and date, or "Follow-up: done".

The text file is not used for restore.

## Backup reminder

- `lastBackupAt` (preference in IndexedDB) is written after a JSON or plain text export.
- The reminder is due when `lastBackupAt` is more than 14 days old.
- If no `lastBackupAt` is stored, the reminder is due when the oldest valid timestamp
  across saved links and legacy activity events is more than 14 days old. Invalid dates
  are skipped so an invalid oldest record cannot hide a valid older one. New workspaces
  get 14 days before the first reminder.
- The reminder is a slim banner with a link to Settings → Backup & Restore. It can be
  dismissed for the current browser session and is hidden on Settings.

CSV export was removed from the app.
