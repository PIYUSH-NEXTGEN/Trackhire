# Data Model

Storage: IndexedDB via Dexie (`trackhire-db`), schema version 1. All IDs are UUID strings (`crypto.randomUUID()`).
Timestamps: `createdAt` / `updatedAt` are ISO 8601 UTC instant strings. Date-only fields use local `YYYY-MM-DD` (see `DECISIONS.md` D-004).

## Entities

### companies

| Field | Type | Notes |
|---|---|---|
| id | string | primary key |
| name | string | required, unique case-insensitive (enforced in service) |
| website | string? | |
| linkedinUrl | string? | |
| industry | string? | |
| location | string? | |
| notes | string? | |
| createdAt, updatedAt | string | ISO instants |

Indexes: `name`, `updatedAt`.

### applications

| Field | Type | Notes |
|---|---|---|
| id | string | primary key |
| companyId | string | references companies.id |
| position | string | required |
| jobUrl | string? | |
| location | string? | |
| workArrangement | string? | Remote / Hybrid / On-site / Not specified |
| employmentType | string? | Internship / Full-time / Part-time / Contract / Freelance / Other |
| salary | number? | |
| currency | string? | ISO 4217 code, e.g. `USD` |
| applicationDate | string | `YYYY-MM-DD`, required |
| source | string? | |
| status | string | one of status constants |
| resumeVersionId | string? | references resumeVersions.id |
| notes | string? | |
| createdAt, updatedAt | string | ISO instants |

Indexes: `companyId`, `status`, `applicationDate`, `source`, `updatedAt`.

### contacts

| Field | Type | Notes |
|---|---|---|
| id | string | primary key |
| companyId | string? | references companies.id |
| name | string | required |
| designation | string? | |
| email | string? | |
| linkedinUrl | string? | |
| phone | string? | |
| notes | string? | |
| createdAt, updatedAt | string | ISO instants |

Indexes: `companyId`, `name`.

### outreach

| Field | Type | Notes |
|---|---|---|
| id | string | primary key |
| companyId | string | references companies.id |
| contactId | string? | references contacts.id |
| applicationId | string? | references applications.id |
| type | string | Cold Email / LinkedIn DM / Referral Request / Recruiter Outreach / Other |
| sentAt | string? | `YYYY-MM-DD`, required for records with status other than Not Sent |
| subject | string? | |
| messageNotes | string? | |
| responseStatus | string | Not Sent / Sent / Delivered / Replied / No Response / Follow-up Needed / Not Interested |
| respondedAt | string? | `YYYY-MM-DD` |
| followUpDate | string? | `YYYY-MM-DD` |
| createdAt, updatedAt | string | ISO instants |

Indexes: `companyId`, `contactId`, `applicationId`, `type`, `responseStatus`, `sentAt`.

### interviews

| Field | Type | Notes |
|---|---|---|
| id | string | primary key |
| applicationId | string | required, references applications.id |
| round | string | e.g. "Round 1" |
| type | string | Technical / HR / Managerial / Behavioral / Assessment / Other |
| scheduledAt | string | ISO instant |
| interviewer | string? | |
| meetingUrl | string? | |
| preparationNotes | string? | |
| questionsAsked | string? | |
| feedback | string? | |
| outcome | string? | |
| checklist | `{ id, label, done }[]` | preparation tasks |
| createdAt, updatedAt | string | ISO instants |

Indexes: `applicationId`, `scheduledAt`.

### followUps (legacy)

Scheduled follow-ups are removed from the app. Follow-ups are tracked by cold DM links
through `savedLinks.followUpDays`. Legacy records stay in IndexedDB but are not shown or
exported.

| Field | Type | Notes |
|---|---|---|
| id | string | primary key |
| applicationId | string? | references applications.id |
| outreachId | string? | references outreach.id |
| title | string | required |
| dueAt | string | `YYYY-MM-DD`, required |
| status | `pending` \| `completed` \| `cancelled` | |
| notes | string? | |
| completedAt | string? | ISO instant |
| createdAt, updatedAt | string | ISO instants |

Indexes: `status`, `dueAt`, `applicationId`, `outreachId`.

### activityEvents

| Field | Type | Notes |
|---|---|---|
| id | string | primary key |
| entityType | `application` \| `outreach` \| `interview` \| `followUp` \| `contact` \| `company` \| `goal` | |
| entityId | string | |
| eventType | string | e.g. `application.created`, `application.status_changed` |
| description | string | |
| occurredAt | string | ISO instant |
| metadata | Record<string, unknown>? | e.g. `{ from, to }` |

Indexes: `occurredAt`, `entityType`, `entityId`, `eventType`.

Events are append-only. Deleting an entity keeps its events as history.

### resumeVersions

| Field | Type | Notes |
|---|---|---|
| id | string | primary key |
| name | string | required |
| description | string? | |
| createdAt, updatedAt | string | ISO instants |

### savedLinks

Dashboard quick-save links (database version 3). Job portal links and cold DM links
live here. Cold DM links can store a follow-up day count; the follow-up date is derived
from `createdAt` + `followUpDays`. Backups export job portal links only.

| Field | Type | Notes |
|---|---|---|
| id | string | primary key |
| kind | `jobPortal` \| `coldDm` | section on the Dashboard |
| url | string | normalized http/https link, up to 1000 characters |
| followUpDays | number? | cold DM links only; whole number 1..365 |
| createdAt, updatedAt | string | ISO instants |

Links are unique by `kind` + `url`. Deleting a link removes only that link.

### goals

| Field | Type | Notes |
|---|---|---|
| id | string | primary key |
| activityType | string | e.g. `application`, `cold_email`, `linkedin_dm` |
| target | number | positive integer |
| period | `daily` \| `weekly` | |
| enabled | boolean | |
| createdAt, updatedAt | string | ISO instants |

### preferences

Key-value table for workspace preferences.

| Field | Type | Notes |
|---|---|---|
| key | string | primary key |
| value | unknown | JSON-serializable |

Known keys: `theme` (`light` \| `dark` \| `system`), `lastBackupAt` (ISO instant), `defaultCurrency`.

## Relationships

- Company 1—N Applications, Contacts, Outreach.
- Contact 1—N Outreach (optional link).
- Application 1—N Interviews (required link); 0..N Outreach (optional links).
- ActivityEvent references any entity by `entityType` + `entityId` without a foreign key.

## Deletion rules

See `DECISIONS.md` D-006. Deletion of a company is blocked while dependents exist. Dependent references are detached rather than deleting unrelated records. Related cleanup runs in a transaction.
