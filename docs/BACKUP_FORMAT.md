# Backup Format

Contract for TrackHire JSON backups (format version 1, schema version 1) and CSV exports.
The code that implements this contract is in `src/services/backup/`.

## JSON backup file

- Encoding: UTF-8 JSON. Maximum file size: 25 MB.
- File name: `trackhire-backup-YYYYMMDD-HHmmss.json` in UTC (for example
  `trackhire-backup-20261226-101500.json`). The browser saves the file; no data leaves the device.
- Export reads all tables inside one read transaction, so the snapshot is consistent.
  Records are sorted by `id`; preferences are sorted by `key`.
- The file is not encrypted. Anyone with the file can read it.

```json
{
  "format": "trackhire-backup",
  "formatVersion": 1,
  "schemaVersion": 1,
  "exportedAt": "2026-12-26T10:15:00.000Z",
  "appVersion": "0.1.0",
  "data": {
    "companies": [],
    "applications": [],
    "contacts": [],
    "outreach": [],
    "interviews": [],
    "followUps": [],
    "resumeVersions": [],
    "savedLinks": [],
    "activityEvents": [],
    "preferences": [],
    "searchCounts": {
      "applied": 0,
      "outreach": 0,
      "replied": 0,
      "interviews": 0,
      "rejected": 0,
      "offers": 0
    }
  }
}
```

### Header fields

| Field | Required | Meaning |
|---|---|---|
| format | yes | Always `"trackhire-backup"`. Other values are rejected. |
| formatVersion | yes | `1`. A higher or lower value is rejected as unsupported. |
| schemaVersion | yes | Database schema version (`1`). A higher value is rejected with "update TrackHire" guidance. |
| exportedAt | yes | ISO 8601 UTC instant of the export. |
| appVersion | yes | App version string that wrote the file. |
| data | yes | Object with every table below and `searchCounts`. Unknown keys are rejected; older backups without `searchCounts` default to zero counters. |

### Record rules

Validation is strict (`zod` strict objects): unknown fields are rejected. Optional
fields may be omitted. Empty strings are allowed for optional text fields.
Timestamps are ISO 8601 UTC instants (`YYYY-MM-DDTHH:mm:ss(.sss)Z`). Date-only
fields use local calendar dates (`YYYY-MM-DD`) and must be real dates.
IDs are non-empty strings, unique within their table.

`searchCounts` stores the home-page tally: `applied`, `outreach`, `replied`,
`interviews`, `rejected`, and `offers`. Every field is a whole number from `0` to
`999999`. It lives in browser local storage rather than IndexedDB, and JSON export
captures it with the rest of the snapshot.

| Table | Key | Required fields | Optional fields |
|---|---|---|---|
| companies | id | id, name (≤120, not blank), createdAt, updatedAt | website, linkedinUrl, industry (≤100), location (≤150), notes (≤5000) |
| applications | id | id, companyId, position (≤150), applicationDate, status, createdAt, updatedAt | jobUrl, location, workArrangement, employmentType, salary (0..1e9), currency (3 letters), source (≤100), resumeVersionId, notes |
| contacts | id | id, name (≤150), createdAt, updatedAt | companyId, designation (≤120), email, linkedinUrl, phone (≤40), notes |
| outreach | id | id, companyId, type, responseStatus, createdAt, updatedAt; sentAt when status is not `Not Sent` | contactId, applicationId, sentAt, subject (≤200), messageNotes, respondedAt, followUpDate |
| interviews | id | id, applicationId, round (≤100), type, scheduledAt, createdAt, updatedAt | interviewer, meetingUrl, preparationNotes, questionsAsked, feedback, outcome, checklist (`{ id, label, done }[]`, max 100) |
| followUps | id | id, title (≤200), dueAt, status, createdAt, updatedAt | applicationId, outreachId, notes, completedAt |
| resumeVersions | id | id, name (≤120), createdAt, updatedAt | description |
| savedLinks | id | id, kind (`jobPortal`), url (http/https, ≤1000), createdAt, updatedAt | followUpDays (whole number 1..365) |
| goals | id | id, activityType, target (whole number 1..10000), period, enabled, createdAt, updatedAt | none |
| activityEvents | id | id, entityType, entityId, eventType, description, occurredAt | metadata (JSON object) |
| preferences | key | key, value | none |

Enum values match `src/types/domain.ts`:

- application status: Interested, Applied, Under Review, Assessment, Interview Scheduled,
  Interview Completed, Offer Received, Rejected, Withdrawn, Ghosted.
- employment type: Internship, Full-time, Part-time, Contract, Freelance, Other.
- work arrangement: Remote, Hybrid, On-site, Not specified.
- outreach type: Cold Email, LinkedIn DM, Referral Request, Recruiter Outreach, Other.
- response status: Not Sent, Sent, Delivered, Replied, No Response, Follow-up Needed, Not Interested.
- interview type: Technical, HR, Managerial, Behavioral, Assessment, Other.
- follow-up status: pending, completed, cancelled.
- goal activity type: application, cold_email, linkedin_dm, outreach; period: daily, weekly.
- activity entity type: application, outreach, interview, followUp, contact, company, goal, resumeVersion.

Known preferences: `theme` (`light`, `dark`, or `system`) and `lastBackupAt` (ISO instant).
New users start in `light` mode until they choose `dark`. Other preference keys are allowed
with any JSON value. Export includes `lastBackupAt` from before the export; TrackHire writes
the new time after the download starts.

### Integrity rules

After record validation, TrackHire checks the backup as one unit:

- No duplicate `id` in any table. No duplicate preference `key`.
- Company names are unique case-insensitively within the backup.
- `applications.companyId` and `contacts.companyId` must exist in `companies`.
- `applications.resumeVersionId`, `contacts.companyId`, `outreach.contactId`,
  `outreach.applicationId`, `followUps.applicationId`, and `followUps.outreachId` must
  exist in the matching table.
- `outreach.companyId` and `interviews.applicationId` must exist.
- Activity events may point to records that no longer exist. They are history and are
  allowed.

### Validation order and error codes

`parseBackupText` runs these steps and returns one of these codes on failure. Nothing
touches the database during validation.

1. Size check -> `TOO_LARGE`.
2. JSON parse -> `INVALID_JSON`.
3. Format identifier -> `NOT_A_BACKUP`.
4. Format version and schema version -> `UNSUPPORTED_VERSION` or `NEWER_SCHEMA`.
5. Record schema -> `INVALID_DATA`, with field paths.
6. Integrity rules -> `INVALID_REFERENCES`, with duplicate or missing-link details.

At most 20 issues are shown; the rest are counted.

## Import behavior

The page shows a preview before any change:

- export time, app version, format and schema version;
- count per table; in merge mode, how many incoming entries already exist;
- number of new entries and skipped entries;
- company-name conflicts for merge.

Modes:

- **Merge with current data** (default): adds entries whose ID (or preference key) is not
  in the database. Entries with an existing ID are skipped and not changed. Existing
  preferences are kept. Home counters are filled from the backup only when this browser's
  counters are all zero; existing non-zero counters are kept. Merge is blocked when a
  backup company has the same name (case-insensitive) as a company in the database with a
  different ID, because that would create duplicate company names. Nothing is written if
  merge is blocked.
- **Replace all data**: clears every table (including activity events and preferences)
  and writes the backup, and restores the backup's home counters. A confirmation dialog
  is required. This cannot be undone from TrackHire, so export a backup first if needed.
  Cold DM links are not part of backups, so replace keeps them on the device.

Saved links in a backup are job portal links only. Cold DM links never leave the browser.

All writes for one import run in one read-write IndexedDB transaction. If any write fails
(for example because browser storage is full), the transaction rolls back and the database
is unchanged. The UI reports the error and keeps the preview so the user can retry.

After a successful replace, the app re-applies the restored theme preference and refreshes
the backup reminder.

## CSV export

Exports include applications, outreach, contacts, interviews, and home counters. The
Settings page currently offers Applications and Home counters CSV files.

- Encoding: UTF-8 with a byte order mark (U+FEFF).
- Line endings: CRLF. Trailing CRLF after the last row.
- Every cell (including headers) is enclosed in double quotes. Inner double quotes are
  doubled. Commas and newlines inside cells are kept inside quotes.
- Formula injection protection: a value that starts with `=`, `+`, `-`, `@`, tab, or
  carriage return gets a leading apostrophe (`'`) before quoting. This also applies to
  user text that begins with a minus sign.
- Files contain only their own record type plus names of linked records.
- File names: `trackhire-applications-YYYY-MM-DD.csv`, `trackhire-outreach-YYYY-MM-DD.csv`,
  `trackhire-contacts-YYYY-MM-DD.csv`, `trackhire-interviews-YYYY-MM-DD.csv`, and
  `trackhire-counters-YYYY-MM-DD.csv` using the local date.

Columns:

- **applications**: Company, Position, Job URL, Location, Work arrangement, Employment type,
  Salary, Currency, Application date, Source, Status, Resume version, Notes, Created at,
  Updated at.
- **outreach**: Company, Contact, Contact email, Contact designation, Application
  (`Position (Company)`), Outreach type, Date sent, Subject, Message notes, Response
  status, Responded date, Follow-up date, Created at, Updated at.
- **contacts**: Name, Designation, Company, Email, LinkedIn URL, Phone, Notes, Created at,
  Updated at.
- **interviews**: Company, Position, Round, Interview type, Scheduled at, Interviewer,
  Meeting URL, Preparation notes, Questions asked, Feedback, Outcome, Preparation tasks
  (`Label: done; Label: pending`), Created at, Updated at.
- **counters**: Jobs applied, Cold DMs & emails, People replied, Interviews, Rejected,
  Offers. One data row holds the current home-page tally totals.

Missing optional values become empty cells. Linked names that cannot be found become empty
cells (interviews) or `Unknown company` (applications/outreach interview labels where
needed).

## Backup reminder

- `lastBackupAt` (preference) is written after a JSON export download starts.
- The reminder is due when `lastBackupAt` is more than 14 days old.
- If no `lastBackupAt` is stored, the reminder is due when the oldest activity event is
  more than 14 days old. New workspaces get 14 days before the first reminder.
- The reminder is a slim banner with a link to Settings > Backup & Restore. It can be dismissed
  for the current browser session and is hidden on Settings.
- The reminder only prompts the user to export. Local storage is not described as safe or
  permanent.
