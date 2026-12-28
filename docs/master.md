# MASTER.md
# Personal Job Search Tracker

> **Historical document.** This is the original product specification. The current app
> scope is smaller and is described in `README.md`, `docs/BACKUP_FORMAT.md`,
> `docs/DATA_MODEL.md`, and `docs/IMPLEMENTATION_PLAN.md`. Applications, contacts,
> interviews, outreach, resumes, analytics, scheduled follow-ups, and CSV export are no
> longer part of the app.

> A privacy-first, local-first platform to manage, track, and analyze your entire job search journey.

**Project Type:** Personal Productivity / Job Search CRM  
**Architecture:** Local-first, browser-based  
**Authentication:** None  
**Data Storage:** IndexedDB  
**Deployment:** Static hosting  
**Status:** Planning / Development

---

# 1. Product Vision

## 1.1 Overview

Build a modern, beautiful, privacy-first job search management application that allows individuals to organize and track their entire job-hunting journey from one place.

People apply to dozens or hundreds of jobs, send cold emails, reach out to recruiters on LinkedIn, attend interviews, receive rejections, and sometimes get offers.

However, keeping track of all these activities manually becomes difficult.

This application solves that problem by providing a centralized personal job search command center.

Users should be able to:

- Track job applications.
- Track cold emails and LinkedIn outreach.
- Maintain a database of companies, recruiters, HRs, and contacts.
- Track responses, interviews, rejections, and offers.
- Schedule and manage follow-ups.
- Monitor their job search activity.
- Analyze their application and outreach performance.
- Set daily and weekly job search goals.
- Export and restore their data whenever needed.

## 1.2 Core Philosophy

The application must follow these principles:

1. **No Account Required:** Users should never need to register or log in.
2. **Privacy First:** Personal job search data stays inside the user's browser.
3. **Local First:** The application must work without an internet connection after it has loaded.
4. **Data Ownership:** Users own their information and can export it whenever they want.
5. **Fast Data Entry:** Adding an application or outreach record should take as little time as possible.
6. **Meaningful Analytics:** Show useful insights instead of displaying meaningless numbers.
7. **Exceptional UX:** The product should feel like a polished productivity application, not a generic admin dashboard.

## 1.3 Product Positioning

Position the product as:

**Your personal command center for the job search.**

The application should answer five important questions:

- How much effort am I putting into my job search?
- Where have I applied?
- Who have I contacted?
- What's happening with my applications?
- What's actually working?

---

# 2. Target Audience

The application should support:

- College students looking for internships.
- Fresh graduates searching for their first job.
- Developers looking for software engineering positions.
- Experienced professionals switching jobs.
- Freelancers searching for opportunities.
- Anyone managing multiple job applications and professional outreach activities.

Do not hardcode the product around software engineering jobs. It should be flexible enough to support different industries and job types.

---

# 3. Core Features

## 3.1 Dashboard

The dashboard is the central overview of the user's job search.

It should provide a clear understanding of current activity and progress.

### Overview Statistics

Display:

- Total job applications.
- Total cold emails.
- Total cold DMs.
- Total outreach activities.
- Total responses received.
- Total interviews.
- Total offers.
- Total rejections.
- Active applications.
- Pending follow-ups.

All statistics must be calculated automatically from stored records.

### Dashboard Sections

**A. Statistics Cards**

Display important metrics using clean, minimal cards.

**B. Activity Heatmap**

A GitHub contribution-style heatmap showing daily job search activity.

Track:
- Applications submitted.
- Cold emails sent.
- Cold DMs sent.
- Interviews attended.

Allow users to switch between activity categories.

**C. Application Funnel**

Visualize the progression:

Applied → Assessment → Interview → Offer / Rejection.

Use actual application records rather than manually maintained counters.

**D. Recent Activity**

Show recent events:

- New application.
- Outreach sent.
- Response received.
- Interview scheduled.
- Status changed.
- Follow-up completed.

**E. Upcoming Tasks**

Display:

- Follow-ups due today.
- Overdue follow-ups.
- Upcoming interviews.
- Application deadlines.

**F. Quick Actions**

Provide accessible actions:

- Add Application.
- Add Cold Email.
- Add Cold DM.
- Add Contact.
- Schedule Follow-up.

---

## 3.2 Job Application Management

Users should be able to create, view, edit, delete, filter, search, and organize job applications.

### Application Fields

| Field | Required |
|---|---|
| Company name | Yes |
| Job title / Position | Yes |
| Job posting URL | No |
| Company website | No |
| Location | No |
| Work arrangement | No |
| Employment type | No |
| Salary / Stipend | No |
| Application date | Yes |
| Application source | No |
| Current status | Yes |
| Resume version | No |
| Notes | No |

### Employment Types

- Internship
- Full-time
- Part-time
- Contract
- Freelance
- Other

### Work Arrangements

- Remote
- Hybrid
- On-site
- Not specified

### Application Sources

Allow users to select or create sources.

Suggested defaults:

- LinkedIn
- Wellfound
- Naukri
- Company Website
- Referral
- Indeed
- Cold Outreach
- Other

### Application Statuses

- Interested
- Applied
- Under Review
- Assessment
- Interview Scheduled
- Interview Completed
- Offer Received
- Rejected
- Withdrawn
- Ghosted

Allow users to customize statuses eventually.

### Application Views

Provide multiple ways to visualize applications:

**Table View**
- Company
- Position
- Applied Date
- Status
- Source
- Latest Activity

**Kanban View**
- Group applications by status.
- Drag and drop cards between columns.
- Update the application status automatically.
- Preserve status-change history.

**List View**
- Compact view for quickly browsing many applications.

### Application Details

Each application should have a dedicated details view containing:

- Company information.
- Job information.
- Application status.
- Associated contacts.
- Associated outreach.
- Interview history.
- Notes.
- Status history.
- Activity timeline.

---

## 3.3 Cold Outreach Management

This is one of the primary differentiating features.

Users should be able to manage all their professional outreach activities independently of job applications.

### Outreach Types

- Cold Email
- LinkedIn DM
- Referral Request
- Recruiter Outreach
- Other

### Outreach Fields

| Field | Required |
|---|---|
| Company | Yes |
| Contact person | No |
| Designation | No |
| Email | No |
| LinkedIn URL | No |
| Outreach type | Yes |
| Date sent | Yes |
| Email subject | No |
| Message notes | No |
| Associated application | No |
| Response status | Yes |
| Follow-up date | No |

### Response Statuses

- Not Sent
- Sent
- Delivered (manually recorded)
- Replied
- No Response
- Follow-up Needed
- Not Interested

Do not pretend to automatically detect delivery or replies. These are manual records in the initial version.

### Outreach Dashboard

Display:

- Total cold emails.
- Total LinkedIn DMs.
- Total replies.
- Pending responses.
- Follow-ups due.
- Response rate.

### Outreach History

Provide filters for:

- Company.
- Contact person.
- Outreach type.
- Response status.
- Date range.

Users should be able to quickly identify whom they contacted and when.

---

## 3.4 Company and Contact Management

Build a lightweight CRM for job search-related companies and professional contacts.

### Company Records

Store:

- Company name.
- Website.
- LinkedIn page.
- Industry.
- Location.
- Notes.
- Associated applications.
- Associated contacts.

### Contact Records

Store:

- Full name.
- Designation.
- Company.
- Email.
- LinkedIn profile.
- Phone (optional).
- Notes.
- Associated outreach history.

### Important Data Relationship

A company can have:

- Multiple job applications.
- Multiple recruiters.
- Multiple contacts.
- Multiple outreach records.

A contact can be associated with multiple outreach activities.

Do not duplicate the same company or contact unnecessarily.

---

## 3.5 Follow-up Management

A dedicated follow-up system should help users avoid forgetting important conversations.

### Features

- Schedule follow-ups.
- Select custom follow-up dates.
- Associate follow-ups with applications or outreach.
- Mark follow-ups as completed.
- Reschedule follow-ups.
- Add follow-up notes.

### Dashboard Categories

- Due Today.
- Upcoming.
- Overdue.
- Completed.

### Suggested Workflow

1. User sends a cold email.
2. User schedules a follow-up.
3. Follow-up appears in the dashboard.
4. User receives an in-app reminder when opening the application.
5. User completes or reschedules it.

The application must not imply that browser notifications or background reminders are guaranteed.

---

## 3.6 Interview Management

Allow users to track every interview round.

### Interview Fields

- Associated application.
- Company.
- Position.
- Interview round.
- Interview type.
- Scheduled date and time.
- Interviewer.
- Meeting URL.
- Preparation notes.
- Questions asked.
- Feedback.
- Outcome.

### Interview Types

- Technical
- HR
- Managerial
- Behavioral
- Assessment
- Other

### Interview Preparation

Provide a checklist for each interview:

- Research company.
- Review job description.
- Prepare project explanations.
- Revise relevant technical concepts.
- Prepare questions for interviewer.

Users should be able to add custom preparation tasks.

---

## 3.7 Analytics and Insights

Analytics should be one of the most valuable parts of the product.

The objective is to convert job search activity into useful information.

### A. Application Analytics

- Applications over time.
- Applications by source.
- Applications by employment type.
- Applications by status.
- Applications by company.
- Weekly and monthly trends.

### B. Outreach Analytics

- Total cold emails.
- Total cold DMs.
- Responses received.
- Response rate by outreach method.
- Response rate over time.
- Best-performing outreach channel.

### C. Conversion Metrics

Calculate:

Response Rate = (Responses / Outreach Sent) × 100

Interview Rate = (Applications Resulting in Interviews / Applications) × 100

Offer Rate = (Applications Resulting in Offers / Applications) × 100

Keep metric definitions consistent and document their denominators.

Avoid misleading analytics when the sample size is too small.

### D. Resume Performance

Allow users to associate a resume version with each application.

Analyze:

- Applications per resume version.
- Interviews per resume version.
- Offers per resume version.
- Interview conversion by resume version.

Clearly communicate that these comparisons are observational, not proof that a resume caused a particular outcome.

### E. Job Search Insights

Generate rule-based insights such as:

- LinkedIn outreach has produced more replies than email outreach.
- Most applications are still awaiting responses.
- Your application activity increased this week.
- Follow-ups are overdue.
- Your interview conversion has improved.

Do not introduce AI or external API dependencies for these insights in the MVP.

---

## 3.8 Goals and Productivity

Users should be able to define daily and weekly targets.

Examples:

- 5 job applications per day.
- 10 cold DMs per day.
- 5 cold emails per day.
- 25 applications per week.

### Features

- Daily goals.
- Weekly goals.
- Progress indicators.
- Activity streaks.
- Goal completion history.
- Customizable targets.

Streaks should encourage consistency without penalizing users unfairly.

---

## 3.9 Activity Timeline

Maintain a chronological history of important events.

Examples:

- Application created.
- Application submitted.
- Status changed.
- Outreach sent.
- Response received.
- Follow-up completed.
- Interview scheduled.
- Interview completed.
- Offer received.

The timeline should help users reconstruct the complete history of their job search.

Do not rely solely on the current application status to represent historical activity.

---

## 3.10 Backup, Restore and Data Export

This is a critical feature, not an optional enhancement.

Because all user data is stored locally, data portability and backup reliability are essential.

### JSON Export

Export the complete database into a versioned JSON backup.

Include:

- Applications.
- Companies.
- Contacts.
- Outreach.
- Interviews.
- Follow-ups.
- Resume versions.
- Goals.
- Activity events.
- User preferences.

Include a backup schema version and export timestamp.

### JSON Import

Allow users to restore a previous backup.

Requirements:

- Validate the file before importing.
- Validate its schema version.
- Reject malformed data.
- Detect duplicate records.
- Handle incompatible versions safely.
- Provide an import preview.
- Ask for confirmation before replacing existing data.
- Never silently overwrite user data.

Support both merge and full restore modes where practical.

### CSV Export

Allow exporting:

- Applications.
- Outreach records.
- Contacts.
- Interview records.

CSV files should be compatible with common spreadsheet applications.

### Backup Reminders

Display a subtle reminder when the user has not exported a backup for a while.

Never claim data is permanently safe just because it is stored in IndexedDB.

---

# 4. Additional Features

These are future enhancements, not requirements for the initial MVP.

## 4.1 Resume Version Management

Allow users to maintain multiple resume versions.

Examples:

- Backend Resume.
- Full Stack Resume.
- ML Resume.
- General Resume.

Track which resume was used for each application.

Avoid storing actual resume files in the initial version unless there is a clear need.

## 4.2 Weekly Job Search Report

Generate a report containing:

- Applications submitted.
- Outreach activities.
- Replies received.
- Interviews attended.
- Offers received.
- Upcoming follow-ups.
- Comparison with the previous week.

Allow exporting the report.

## 4.3 Command Palette

Implement a keyboard-driven command palette.

Shortcut: Ctrl + K / Cmd + K.

Possible commands:

- Add Application.
- Add Outreach.
- Open Dashboard.
- Search Applications.
- Open Analytics.
- Export Backup.

## 4.4 PWA Support

Allow users to install the application on their desktop or mobile device.

Requirements:

- Web app manifest.
- Service worker.
- Offline application shell.
- Cached static assets.
- Reliable local database access.

## 4.5 Advanced Search

Provide global search across:

- Companies.
- Applications.
- Contacts.
- Emails.
- Outreach.
- Notes.

---

# 5. Product Scope and Priorities

Build the product incrementally.

## MVP: Must Have

1. Dashboard.
2. Application management.
3. Outreach management.
4. Company and contact management.
5. Application status tracking.
6. Basic analytics.
7. Follow-up management.
8. JSON export/import.
9. CSV export.
10. Responsive UI.
11. IndexedDB persistence.

## Version 1.1

1. Kanban board.
2. Interview management.
3. Activity timeline.
4. Activity heatmap.
5. Daily and weekly goals.
6. Advanced filters.
7. Command palette.
8. PWA support.

## Version 2.0

1. Resume version analytics.
2. Weekly reports.
3. Advanced conversion analytics.
4. Custom application statuses.
5. More sophisticated productivity insights.
6. Optional cloud synchronization, only if explicitly introduced as a separate feature.

Do not implement future features prematurely.

---

# 6. Technical Architecture

## 6.1 Architecture Philosophy

Use a local-first architecture.

The frontend should own the application logic and persist user data directly in the browser.

There should be no mandatory backend, authentication service, cloud database, or external API dependency.

The application must remain useful even without an internet connection.

## 6.2 Recommended Technology Stack

| Technology | Purpose |
|---|---|
| React | UI development |
| TypeScript | Type safety |
| Vite | Build tooling |
| Tailwind CSS | Styling |
| shadcn/ui | UI components |
| Zustand | Application state |
| Dexie.js | IndexedDB abstraction |
| Zod | Runtime validation |
| Recharts | Analytics charts |
| Framer Motion | Animations |
| date-fns | Date operations |
| Lucide | Icons |
| Vitest | Unit testing |
| React Testing Library | Component testing |
| Playwright | E2E testing |

Use current stable, mutually compatible versions when implementation begins.

Do not introduce unnecessary libraries.

## 6.3 High-Level Architecture

```text
React Application
       |
       v
Feature Modules
       |
       v
Application Services
       |
       +------ Zustand Store
       |
       +------ Validation (Zod)
       |
       v
Repository Layer
       |
       v
Dexie.js / IndexedDB
       |
       +------ Applications
       +------ Companies
       +------ Contacts
       +------ Outreach
       +------ Interviews
       +------ Follow-ups
       +------ Activity Events
       +------ Goals
       +------ Preferences
       |
       v
Import / Export Services
```

## 6.4 Architecture Requirements

- Separate UI components from business logic.
- Use a repository abstraction for database operations.
- Keep database access out of presentation components.
- Validate data at application boundaries.
- Use typed domain models.
- Use reusable hooks for common operations.
- Keep analytics calculations separate from UI.
- Handle database errors gracefully.
- Avoid unnecessary global state.
- Use transactions for related database operations.

---

# 7. Data Model

Design the database around normalized entities.

Suggested entities:

## Company

```typescript
interface Company {
  id: string;
  name: string;
  website?: string;
  linkedinUrl?: string;
  industry?: string;
  location?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
```

## Application

```typescript
interface Application {
  id: string;
  companyId: string;
  position: string;
  jobUrl?: string;
  location?: string;
  workArrangement?: string;
  employmentType?: string;
  salary?: number;
  currency?: string;
  applicationDate: string;
  source?: string;
  status: string;
  resumeVersionId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
```

## Contact

```typescript
interface Contact {
  id: string;
  companyId?: string;
  name: string;
  designation?: string;
  email?: string;
  linkedinUrl?: string;
  phone?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
```

## Outreach

```typescript
interface Outreach {
  id: string;
  companyId?: string;
  contactId?: string;
  applicationId?: string;
  type: string;
  sentAt?: string;
  subject?: string;
  messageNotes?: string;
  responseStatus: string;
  respondedAt?: string;
  followUpDate?: string;
  createdAt: string;
  updatedAt: string;
}
```

## Interview

```typescript
interface Interview {
  id: string;
  applicationId: string;
  round: string;
  type: string;
  scheduledAt: string;
  interviewer?: string;
  meetingUrl?: string;
  preparationNotes?: string;
  questionsAsked?: string;
  feedback?: string;
  outcome?: string;
  createdAt: string;
  updatedAt: string;
}
```

## FollowUp

```typescript
interface FollowUp {
  id: string;
  applicationId?: string;
  outreachId?: string;
  title: string;
  dueAt: string;
  status: "pending" | "completed" | "cancelled";
  notes?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}
```

## ActivityEvent

```typescript
interface ActivityEvent {
  id: string;
  entityType: string;
  entityId: string;
  eventType: string;
  description: string;
  occurredAt: string;
  metadata?: Record<string, unknown>;
}
```

## ResumeVersion

```typescript
interface ResumeVersion {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}
```

## Goal

```typescript
interface Goal {
  id: string;
  activityType: string;
  target: number;
  period: "daily" | "weekly";
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}
```

These are starting contracts, not final immutable schemas.

Review relationships, indexes, constraints, and migration requirements before implementation.

Use ISO 8601 timestamps and stable IDs.

Avoid duplicating derived statistics in the database.

---

# 8. Data Integrity and Important Business Rules

1. Dashboard statistics must be derived from actual records.
2. Every application should have its own independent status.
3. A company can have multiple applications.
4. A company can have multiple contacts.
5. One contact can have multiple outreach records.
6. Outreach can optionally reference an application.
7. Interviews must be associated with an application.
8. Follow-ups can reference either an application or outreach.
9. Deleting a company must not silently destroy unrelated information.
10. Deleting a record must preserve referential integrity.
11. Important status changes must create activity events.
12. Historical activity must not disappear when the current status changes.
13. Manual historical activity adjustments should be supported separately from application records.
14. Importing backups must not create accidental duplicates.
15. Analytics must use clearly defined calculation rules.

For manual counters, support an optional historical activity entry system instead of allowing users to arbitrarily modify calculated totals.

---

# 9. UI/UX Design Direction

## 9.1 Overall Design

The product should look like a premium productivity tool.

Design inspiration:

- Linear
- Raycast
- Notion
- Superhuman
- Modern analytics dashboards

Do not directly copy these products.

Create a distinct visual identity.

## 9.2 Design Principles

- Minimalist.
- Modern.
- Professional.
- Clean typography.
- Excellent spacing.
- Subtle animations.
- Clear visual hierarchy.
- Responsive layouts.
- Accessible controls.
- Consistent design tokens.

## 9.3 Theme

Support:

- Dark mode.
- Light mode.
- System preference.

Use a refined color palette rather than excessive gradients.

## 9.4 Typography

Preferred options:

- Geist
- Inter

Use consistent typography scales and font weights.

## 9.5 Navigation

Suggested sidebar:

```text
WORKSPACE

Dashboard
Applications
Outreach
Contacts
Interviews
Calendar

INSIGHTS

Analytics
Activity
Goals

PREFERENCES

Settings
Backup & Restore
```

On smaller screens, use a suitable mobile navigation pattern.

## 9.6 Animations

Use Framer Motion for:

- Page transitions.
- Dialog transitions.
- Dropdowns.
- Card interactions.
- Number transitions.
- Kanban movement.
- Loading states.
- Chart appearances.
- Toast notifications.

Animation principles:

- Prefer subtle movement.
- Avoid excessive animation.
- Keep interactions responsive.
- Respect prefers-reduced-motion.
- Never make essential information dependent on animation.

## 9.7 Responsive Design

Support:

- Desktop.
- Laptop.
- Tablet.
- Mobile.

Mobile should not simply be a compressed desktop layout.

Prioritize quick-add functionality, readable tables, and accessible navigation.

---

# 10. Privacy and Security

Privacy is a core product feature.

Requirements:

- No mandatory authentication.
- No personal data sent to a backend.
- No third-party analytics that collect sensitive application data.
- No external API requirement for core features.
- Validate imported data.
- Sanitize user-generated content before rendering.
- Prevent unsafe HTML rendering.
- Protect against malformed backup files.
- Avoid storing unnecessary personal information.
- Clearly explain browser storage limitations.

External fonts, analytics, and other third-party resources should not be required for the core application to function offline.

Never claim that local storage is encrypted or completely secure unless encryption is actually implemented.

If future encryption is introduced, document its threat model and key management carefully.

---

# 11. Performance Requirements

The application should remain responsive with hundreds or thousands of records.

Requirements:

- IndexedDB for persistent structured data.
- Indexed database queries where appropriate.
- Pagination or virtualization for large lists.
- Debounced global search.
- Memoized expensive calculations.
- Lazy loading for non-critical modules.
- Efficient chart rendering.
- Avoid unnecessary component re-renders.
- Avoid loading the entire database into memory for every operation.

Do not optimize prematurely, but design the data access layer to scale reasonably.

---

# 12. Testing Strategy

Testing is mandatory.

## Unit Tests

Test:

- Application CRUD operations.
- Outreach CRUD operations.
- Follow-up calculations.
- Status transitions.
- Analytics formulas.
- Date calculations.
- Import validation.
- Export serialization.
- Duplicate detection.

## Integration Tests

Test:

- Database operations.
- Repository methods.
- Related entity operations.
- Import and restore workflows.
- Database migrations.

## Component Tests

Test:

- Forms.
- Filters.
- Search.
- Status selectors.
- Dashboard statistics.
- Dialogs.
- Empty states.

## E2E Tests

Use Playwright to test:

1. First-time application launch.
2. Creating an application.
3. Editing an application.
4. Deleting an application.
5. Creating outreach.
6. Associating a contact with outreach.
7. Scheduling a follow-up.
8. Updating an application status.
9. Dashboard statistics updating correctly.
10. Exporting a backup.
11. Importing a backup.
12. Refreshing the page and verifying persistence.

Also test offline behavior and browser-storage failure handling.

---

# 13. Development Roadmap

Implement the application in controlled phases.

## Phase 0: Research and Planning

- Study existing job tracking applications.
- Identify common UX patterns.
- Compare competing products.
- Finalize the feature scope.
- Design the data model.
- Define database relationships.
- Define navigation and page structure.
- Establish design tokens.
- Create implementation documentation.

Do not begin implementation until the architecture and MVP scope are understood.

## Phase 1: Foundation

- Initialize project.
- Configure TypeScript.
- Configure Tailwind.
- Set up UI component system.
- Establish folder structure.
- Configure routing.
- Implement theme switching.
- Set up Dexie.js.
- Create database schema.
- Implement migrations.
- Create repository layer.
- Implement basic layout.

## Phase 2: Core Tracking

- Application CRUD.
- Company CRUD.
- Contact CRUD.
- Outreach CRUD.
- Search and filtering.
- Application status management.
- Basic application and outreach views.

## Phase 3: Dashboard

- Statistics cards.
- Recent activity.
- Application pipeline.
- Activity heatmap.
- Charts.
- Quick actions.
- Upcoming follow-ups.

## Phase 4: Workflow Management

- Follow-up management.
- Interview management.
- Activity timeline.
- Calendar.
- Goals and progress tracking.

## Phase 5: Data Management

- JSON export.
- JSON import.
- Backup validation.
- Merge and restore.
- CSV export.
- Backup reminders.
- Storage error handling.

## Phase 6: Polish

- Animations.
- Keyboard shortcuts.
- Command palette.
- Responsive improvements.
- Empty states.
- Loading states.
- Accessibility.
- PWA support.

## Phase 7: Quality Assurance

- Unit tests.
- Integration tests.
- E2E tests.
- Performance checks.
- Security review.
- Browser compatibility.
- Production build verification.

---

# 14. Folder Structure

Suggested structure:

```text
src/
├── app/
│   ├── router/
│   ├── providers/
│   └── layouts/
│
├── components/
│   ├── ui/
│   ├── shared/
│   └── charts/
│
├── features/
│   ├── dashboard/
│   ├── applications/
│   ├── outreach/
│   ├── companies/
│   ├── contacts/
│   ├── interviews/
│   ├── follow-ups/
│   ├── analytics/
│   ├── activity/
│   ├── goals/
│   └── settings/
│
├── db/
│   ├── database.ts
│   ├── schema.ts
│   ├── migrations/
│   └── repositories/
│
├── services/
│   ├── analytics/
│   ├── backup/
│   ├── import-export/
│   └── activity/
│
├── hooks/
├── stores/
├── types/
├── lib/
├── utils/
├── constants/
└── styles/
```

This is a proposed structure. Adjust it when there is a clear architectural reason.

Avoid creating unnecessary abstractions and empty directories.

---

# 15. Non-Functional Requirements

| Category | Requirement |
|---|---|
| Reliability | No accidental data loss |
| Privacy | Local-only user data |
| Performance | Responsive with large datasets |
| Accessibility | Keyboard and screen-reader support |
| Responsiveness | Mobile, tablet and desktop |
| Maintainability | Modular architecture |
| Portability | JSON and CSV export |
| Offline | Core functionality available offline |
| Usability | Quick record creation |
| Compatibility | Modern browsers |

---

# 16. Definition of Done

A feature is not complete simply because its UI exists.

Before marking any feature complete:

- Business logic works.
- Data persists correctly.
- Validation is implemented.
- Error states are handled.
- Loading states are handled.
- Empty states are handled.
- Responsive layout works.
- Accessibility has been considered.
- Relevant tests pass.
- No obvious console errors.
- No regressions in existing functionality.

For backup functionality, verify actual round-trip integrity by exporting, importing and comparing records.

---

# 17. Instructions for AI Coding Agents

You are acting as a senior software engineer and technical architect working on this project.

Follow these rules throughout development.

## Before Coding

1. Read this entire MASTER.md.
2. Inspect the existing repository.
3. Understand existing dependencies and conventions.
4. Read relevant documentation.
5. Identify architectural risks.
6. Understand the data model before creating database code.
7. Break work into small implementation phases.
8. Ask questions whenever requirements are ambiguous.

Do not assume that an undocumented implementation decision is acceptable.

## During Development

- Follow TypeScript best practices.
- Use strict typing.
- Avoid `any` unless genuinely necessary and documented.
- Keep components reasonably small.
- Avoid giant files.
- Separate business logic from UI.
- Use reusable components where appropriate.
- Avoid unnecessary dependencies.
- Avoid duplicated business logic.
- Follow consistent naming conventions.
- Handle errors explicitly.
- Write meaningful tests.
- Maintain existing functionality.

## UI/UX Standards

- Do not create generic AI-generated-looking dashboards.
- Avoid excessive gradients and glassmorphism.
- Avoid unnecessary decorative elements.
- Do not overuse cards.
- Maintain consistent spacing and typography.
- Ensure every interaction has a purpose.
- Make forms fast and intuitive.
- Provide useful empty states.
- Ensure the interface feels polished on mobile.

## Engineering Standards

- Never silently discard user data.
- Never implement fake functionality.
- Never use mock data in production features unless explicitly intended.
- Never claim tests passed without running them.
- Never ignore TypeScript errors.
- Never suppress errors simply to make the build pass.
- Never introduce dependencies without a reason.
- Review security and performance implications.
- Maintain documentation when architecture changes.

## Progress Reporting

After every implementation phase, report:

1. What was implemented.
2. Files created or modified.
3. Architectural decisions.
4. Tests executed.
5. Test results.
6. Known issues.
7. Remaining work.
8. Recommended next step.

Do not mark incomplete work as completed.

---

# 18. Final Product Vision

The final application should be a polished, dependable and genuinely useful personal job search management system.

It should combine:

- Job application tracking.
- Professional outreach CRM.
- Contact management.
- Interview management.
- Follow-up scheduling.
- Productivity tracking.
- Meaningful analytics.
- Privacy-first local storage.
- Reliable data portability.

The user should be able to open the application, record a new application in seconds, understand their job search progress immediately, identify pending follow-ups, and analyze their performance without needing an account or internet connection.

**Build a product that people genuinely want to use every day, not just a dashboard that looks impressive in screenshots.**