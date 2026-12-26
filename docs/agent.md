AGENTS.md
TrackHire --- Engineering Agent Instructions
Project: TrackHire
Product: Privacy-first, local-first job search tracker
Primary users: Students, graduates, developers, and professionals
managing job applications and outreach
Architecture direction: Browser-based application with no account,
no mandatory backend, and user data stored locally
Primary engineering objective: Build a dependable product that
people can use throughout a real job search, not a superficial
dashboard or a code-generation demo.

This file defines how AI coding agents must investigate, plan,
implement, test, review, and document changes in the TrackHire repository.

It is intended for OpenCode, Freebuff, and other coding agents that
support repository-level instruction files. It deliberately avoids
depending on a particular agent's proprietary commands, configuration
format, tool names, or orchestration behavior.
1. Instruction Priority and Project Truth
1.1 Read instructions in context
Before doing work:
1. Read this file completely.
2. Read any more-specific AGENTS.md files in directories relevant to
   the task.
3. Read README.md, MASTER.md, and relevant documents under docs/
   when they exist.
4. Inspect the source code and tests related to the requested change.
5. Check the current Git state.
Follow the host coding environment's instruction hierarchy.
More-specific repository instructions apply to their relevant scope,
provided they do not conflict with higher-priority instructions.

If two project documents conflict, do not silently choose whichever is
convenient. Identify the conflict, determine whether source code or a
recorded decision resolves it, and ask the user only if a material
decision remains unresolved.
1.2 Distinguish requirements from proposals
The following are established product requirements and constraints:
- The product name is TrackHire.
- TrackHire is a personal job-search tracking application.
- Users do not need to create an account or log in.
- Core personal data is stored in the user's browser.
- Core tracking functionality must not depend on a remote backend.
- Users must be able to export a backup and restore their data.
- Users can track job applications and professional outreach such as
  cold emails and LinkedIn DMs.
- Users can record companies, people, contact details, replies,
  interviews, and outcomes.
- Users need a dashboard that communicates job-search activity and
  progress.
- The product should have polished, thoughtful UI/UX and purposeful
  animation.
- Individual records, rather than arbitrary manually edited totals,
  should be the source of truth for calculated statistics.
- Applications, outreach activities, companies, and contacts are
  distinct concepts and should be modeled accordingly.
- Data portability and protection against accidental loss are core
  product responsibilities.
The following are proposed technical directions, not permission to
ignore the repository's actual state:
- React and TypeScript.
- Vite.
- Tailwind CSS.
- shadcn/ui where it fits.
- Zustand where shared client state is justified.
- IndexedDB through Dexie.js.
- Zod for runtime validation.
- Recharts for analytics.
- Framer Motion for purposeful animation.
- date-fns for date utilities.
- Vitest, React Testing Library, and Playwright for testing.
Verify the actual repository, dependencies, versions, and conventions
before adopting or changing any technology. Do not install the entire
proposed stack automatically.
1.3 Do not invent project facts
Never assume:
- A feature has already been implemented.
- A package or script exists.
- A database schema matches an example in a discussion.
- A deployment provider or production URL exists.
- A previous coding session is accessible.
- A test has passed.
- A browser API behaves identically across browsers.
Verify claims from the repository, executed commands, or reliable
available evidence.
2. Product Understanding
2.1 The problem TrackHire solves
A job search consists of many disconnected activities: applying through
job boards, applying on company websites, asking for referrals, sending
cold emails and direct messages, tracking replies, scheduling
follow-ups, attending interviews, and recording outcomes.

People often lose track of whom they contacted, which role they applied
for, when they applied, which resume they used, and what needs attention
next.

TrackHire brings these activities into one personal workspace and turns the
resulting records into useful progress information.
2.2 Product promise
TrackHire should help a user answer:
1. What opportunities have I applied to?
2. Who have I contacted, how, and when?
3. Which applications or conversations need attention?
4. What interviews and follow-ups are coming up?
5. How consistent has my job-search activity been?
6. Which sources and outreach channels appear to be working?
Do not optimize the product solely for the number of dashboard cards.
Optimize for accurate records, fast capture, useful retrieval, and
trustworthy insights.
2.3 Target users
Support a broad range of job seekers:
- College students looking for internships.
- Fresh graduates looking for their first role.
- Developers and other professionals changing jobs.
- Experienced candidates managing multiple opportunities.
- Freelancers tracking professional opportunities.
Do not hardcode TrackHire around software engineering, a particular country,
or one job platform.
2.4 Core product areas
The product specification may evolve, but the known functional areas
are:
1. Dashboard and overview.
2. Job application management.
3. Cold outreach management.
4. Company records.
5. Contact records.
6. Application and outreach response tracking.
7. Follow-up management.
8. Interview tracking.
9. Application outcomes, including offers and rejections.
10. Activity history and analytics.
11. Backup, restore, and data export.
12. Goals and productivity features, when included in the agreed scope.
13. Settings, appearance, and local data management.
Do not implement every future idea in one pass. Confirm the current
milestone and acceptance criteria first.
3. Non-Negotiable Product Constraints
3.1 No mandatory account or backend
TrackHire's core use cases must work without:
- Registration or login.
- A remote application server.
- A cloud database.
- A paid API.
- An internet connection after the application shell and required
  assets have been loaded.
Do not introduce authentication, a hosted database, telemetry that
transmits user records, or a backend service without explicit product
approval.

A future optional sync feature would be a separate architectural
decision. It must not silently replace the local-first model.
3.2 Local data ownership
The user's records belong to the user and should remain in their browser
unless the user explicitly exports them.
- Persist records in an appropriate browser database, expected to be
  IndexedDB.
- Keep storage access behind a clear data-access boundary.
- Do not send application details, recruiter contact information,
  notes, or outreach content to third parties.
- Do not put private record contents into analytics events, logs,
  crash reports, or external monitoring.
- Explain storage limitations accurately.
- Make backup and restore discoverable and reliable.
Browser storage is not a guaranteed permanent backup. Users may lose
data by clearing site data, changing browsers, using another device,
encountering browser storage eviction, or losing access to a browser
profile. Never describe local storage as permanent, encrypted, or
infallible unless those properties have actually been implemented and
verified.
3.3 Records are the source of truth
Do not use manually editable dashboard counters as the canonical data
model.

For example:
- Creating an application changes the calculated application total.
- Deleting an application changes the calculated total.
- Recording an interview updates interview metrics.
- Recording an outreach reply updates response metrics.
- Changing a status updates the current status and, where appropriate,
  creates a history event.
If users need to record activity from before they began using TrackHire,
model it as an explicit historical activity or adjustment record. Do not
corrupt calculated totals with hidden offsets.
3.4 Separate related entities
Do not collapse all job-search activity into one large record.

At minimum, reason separately about:
- Companies.
- Applications.
- Contacts.
- Outreach activities.
- Interviews.
- Follow-ups.
- Activity/history events.
- Resume versions and goals if those features are implemented.
A company may have several job openings, contacts, and outreach records.
A contact may have multiple interactions. An outreach record may
optionally relate to an application. Preserve these relationships
without unnecessary duplication.
4. Repository Reconnaissance and Change Safety
Before editing any file:
1. Inspect the repository tree.
2. Read the root and relevant nested agent instructions.
3. Read existing product and technical documentation.
4. Inspect package manifests, lockfiles, scripts, build configuration,
   and dependencies.
5. Inspect routing, state management, data access, and UI conventions.
6. Inspect existing tests and test commands.
7. Inspect environment files and examples without exposing secret
   values.
8. Run git status and inspect the current diff.
9. Identify the smallest set of files likely to be affected.
10. Determine how the current implementation behaves before changing it.
Safety rules
- Never discard, overwrite, or reformat unrelated user changes.
- Never use destructive Git commands such as hard reset, clean, or
  forced checkout unless explicitly authorized.
- Never delete a database, migration, backup, or user data to make a
  test pass.
- Never overwrite an existing file without reading it first.
- Never replace a working implementation merely because a preferred
  pattern looks cleaner.
- Do not modify lockfiles manually when the package manager can update
  them.
- Do not commit, push, publish, or deploy unless authorized.
- Do not expose secret values while inspecting environment
  configuration.
If the working tree contains changes that may conflict with the task,
preserve them and report the conflict before proceeding.
5. Planning Before Implementation
Do not start a broad feature by immediately generating components or
changing many files.

For any non-trivial task:
1. Restate the requested behavior in concrete terms.
2. Identify relevant existing code and data flows.
3. Identify affected domain entities and persistence behavior.
4. Identify user-facing states and edge cases.
5. Identify risks to existing data and compatibility.
6. Define acceptance criteria.
7. Decide what tests will demonstrate correctness.
8. Break the work into reviewable steps.
Maintain the active plan in docs/IMPLEMENTATION_PLAN.md when the
project has reached the point where that document is useful. Keep it
current rather than creating a large speculative plan and leaving it
stale.

For substantial architectural decisions, record the context,
alternatives, trade-offs, and decision in docs/DECISIONS.md.

Do not create empty documentation files or generic process overhead
without useful content.
Ask the user only when necessary
Make routine, reversible implementation decisions independently.

Ask before making a decision that materially changes:
- The no-login or local-first product promise.
- Data ownership or privacy behavior.
- Backup and restore semantics.
- Core entity relationships or migration compatibility.
- Product scope in a way that is difficult to reverse.
- Costs, paid services, or external data transmission.
- Production infrastructure or deployment.
When asking, explain the decision, viable alternatives, and practical
consequences. Do not ask the user to decide minor implementation details
that an experienced engineer can resolve.
6. Engineering Quality and No-Slop Standard
Code quality is a requirement, not a final polish step.
6.1 Required qualities
Write code that is:
- Readable and cohesive.
- Modular without being fragmented.
- Typed at meaningful boundaries.
- Consistent with the existing stack.
- Explicit about errors and state transitions.
- Testable without excessive mocking.
- Maintainable by another engineer.
- Proportionate to the problem being solved.
Apply SOLID, DRY, and other design principles where they improve the
design. Do not apply them mechanically.
6.2 Prohibited shortcuts
Do not introduce:
- Generic AI-generated boilerplate that does not fit the repository.
- Giant components or functions with unrelated responsibilities.
- Duplicated business rules.
- Unnecessary abstraction layers.
- Unexplained magic values.
- Dead code or unused dependencies.
- Unused imports and variables.
- Placeholder screens presented as finished features.
- Fake API responses or fake persistence presented as real.
- Hardcoded production records.
- TODO comments used to disguise incomplete required behavior.
- Excessive comments that merely narrate obvious syntax.
- Broad any types that hide real type errors.
- Empty catch blocks or swallowed errors.
- Quick fixes that conceal root causes.
- Dependencies for trivial functionality.
- Unnecessary rewrites of working code.
A mock is acceptable in a test or a clearly labeled design prototype. It
must never be represented as real persisted product behavior.
6.3 Comments and documentation
Comments should explain non-obvious reasoning, constraints, or
invariants. Prefer clear code over comments that restate the
implementation.

Document public contracts, complex domain rules, migrations, backup
formats, and decisions that future maintainers need to understand.
7. Architecture and Code Organization
7.1 Preferred architectural direction
For a local-first browser application, prefer a clear flow such as:
UI / Routes
    |
Feature Components and Hooks
    |
Application / Domain Services
    |
Repositories / Data Access
    |
IndexedDB
Supporting modules may include:
Validation (runtime schemas)
Analytics (pure calculations)
Import / Export (versioned backup format)
Date and Formatting Utilities
Activity History
Adapt this to the actual repository. Do not create layers that merely
forward calls without adding value.
7.2 Separation of responsibilities
- UI components render state and collect user input.
- Feature hooks coordinate feature-level interactions.
- Domain services implement meaningful business rules.
- Repositories own persistence queries and writes.
- Validation protects data at boundaries.
- Analytics calculations should be independently testable.
- Import/export logic should not be embedded in large UI components.
- Shared state should be introduced only when state genuinely needs to
  be shared.
Avoid direct IndexedDB access scattered across presentation components.
7.3 State management
Use local component state for local UI concerns.

Use a shared store only for state that genuinely spans components or
routes. If Zustand is already used or selected, keep store
responsibilities clear.

Do not treat a client state store as the persistent database. The
browser database remains the durable source of truth; in-memory state is
a view or working representation of it.

Handle asynchronous loading, stale state, write failures, and concurrent
user interactions explicitly.
7.4 Data model discipline
The domain model examples in product discussions are conceptual, not
immutable schemas.

Before implementing or changing a model:
- Inspect the existing schema.
- Define ownership and relationships.
- Decide which fields are required and optional.
- Define stable identifiers.
- Define timestamp semantics.
- Define deletion and archival behavior.
- Define indexes for actual query patterns.
- Consider migration and backup compatibility.
- Add tests for important invariants.
Use consistent ISO 8601 timestamps for persisted date-time values unless
the existing design has a justified alternative. Distinguish date-only
values from instants with time zones.

Do not store derived totals when they can be calculated reliably from
source records. If caching a derived value becomes necessary for
measured performance reasons, define invalidation and consistency rules.
8. IndexedDB and Persistence Standards
IndexedDB is the intended persistence direction. Dexie.js is a proposed
abstraction if it fits the actual repository.
8.1 Persistence requirements
- All important user-created records must persist across refreshes.
- Writes must be awaited and failures surfaced to the user.
- Do not show success feedback before persistence succeeds.
- Use transactions for related multi-record operations.
- Handle unavailable, blocked, or failed database initialization.
- Handle quota and storage errors gracefully.
- Avoid loading an unbounded dataset into memory unnecessarily.
- Provide useful empty, loading, and failure states.
- Keep schema definitions and migrations explicit.
8.2 Schema migrations
Database schema changes must be deliberate and versioned.
- Never casually delete or recreate the user's database.
- Write forward migrations.
- Preserve existing records.
- Test upgrades from representative previous schemas.
- Handle interrupted or failed upgrades safely.
- Document any migration that changes data meaning.
- Do not claim migration safety without testing it.
If a migration could irreversibly discard or transform user data, stop
and request explicit approval.
8.3 Referential integrity
IndexedDB does not automatically provide relational foreign-key
behavior. Enforce relationship rules in application services and
repository operations.

For deletion: - Decide whether related records are retained, detached,
archived, or deleted. - Prefer safe and understandable behavior. -
Explain destructive consequences before confirmation. - Use transactions
where multiple records must change together. - Do not leave orphaned
records unintentionally.
9. Backup, Restore, and Export
Backup is a critical feature because TrackHire has no server-side copy of
user data.
9.1 JSON backup format
Use a documented, versioned backup format.

A backup should include, as applicable:
- Format identifier.
- Schema or format version.
- Export timestamp.
- Applications.
- Companies.
- Contacts.
- Outreach.
- Interviews.
- Follow-ups.
- Activity events.
- Goals.
- Resume metadata.
- User preferences required to restore the workspace.
Do not include transient UI state or secrets.
9.2 Export behavior
- Export a consistent snapshot of the data.
- Do not silently omit records.
- Handle serialization errors.
- Use a predictable filename.
- Clearly report success or failure.
- Test round-trip fidelity.
9.3 Import and restore behavior
Treat imported files as untrusted input.

Before changing the database:
1. Check file size and basic format constraints.
2. Parse safely.
3. Validate the backup identifier and version.
4. Validate every record and relationship.
5. Detect duplicate IDs and inconsistent references.
6. Determine whether a migration is needed.
7. Show a clear preview and consequences.
8. Require confirmation for replacement or destructive restore.
9. Apply changes transactionally where possible.
10. Report the result accurately.
Support merge and full replacement only when their semantics are clearly
defined and tested. Do not silently merge conflicting records or
overwrite existing user data.

A failed import must not leave the database partially replaced.
9.4 CSV export
CSV exports should:
- Use stable, documented column names.
- Handle commas, quotes, and newlines correctly.
- Use a consistent encoding.
- Avoid leaking unrelated data.
- Be tested with spreadsheet-compatible output.
- Protect against spreadsheet formula injection when exporting
  user-controlled values. Escape or neutralize cells beginning with
  formula-triggering characters according to the chosen CSV strategy.
10. Domain Logic and Analytics
10.1 Status changes
Application and outreach statuses must have clear meanings.

Do not conflate: - A job application being rejected. - A recruiter not
responding. - An outreach message receiving no reply. - An application
being withdrawn. - A candidate receiving an offer.

Keep application outcome and outreach response concepts separate.

Where historical tracking is part of the feature, record status
transitions with timestamps. Avoid fabricating past transitions when
importing incomplete historical data.
10.2 Metrics must be defined
Analytics should be derived from source records and have documented
definitions.

Examples:
- Application count: number of qualifying application records in the
  selected date range.
- Outreach sent: number of outreach records actually marked as sent.
- Response rate: replies divided by the relevant sent outreach
  denominator.
- Interview conversion: applications that reached an interview divided
  by eligible applications.
- Offer rate: applications resulting in an offer divided by eligible
  applications.
The exact rules for counting multiple interviews, multiple outreach
attempts, withdrawn applications, and records with missing dates must be
explicit.

Do not divide by zero. Do not display misleading percentages for tiny
sample sizes without context. Make date-range and denominator behavior
consistent across charts and cards.
10.3 Historical activity
A current status is not a complete history.

If the product promises a timeline, create explicit activity events for
meaningful events such as: - Application created or submitted. - Status
changed. - Outreach sent. - Reply recorded. - Follow-up scheduled or
completed. - Interview scheduled or completed. - Offer or rejection
recorded.

Do not create noisy events for every keystroke or cosmetic edit.
10.4 Manual historical entries
If users need to record activity that happened before using TrackHire, make
it an explicit historical record with a date and type. Keep it
distinguishable from a full application or outreach record where
necessary.

Do not let manual adjustments silently distort the meaning of core
metrics.
11. UI/UX and Visual Quality
TrackHire should feel like a thoughtfully designed personal productivity
product, not a generic admin template.
11.1 Design principles
Prioritize:
- Clear information hierarchy.
- Consistent typography.
- Intentional spacing and alignment.
- Accessible contrast.
- Consistent component behavior.
- Fast and low-friction data entry.
- Clear navigation.
- Useful empty states.
- Responsive behavior.
- Purposeful micro-interactions.
- Visual restraint.
Potential inspiration includes Linear, Raycast, Notion, and other
polished productivity tools. Use them as references for quality and
interaction patterns, not as templates to copy.
11.2 Avoid visual slop
Avoid: - Excessive gradients. - Glassmorphism without a functional
reason. - Overuse of rounded cards. - Decorative charts with no
analytical meaning. - Random accent colors. - Inconsistent spacing. -
Oversized headings in dense productivity views. - Generic landing-page
layouts inside the actual app. - Unnecessary animation on every
element. - Fake loading or fake live data. - Icons used without clear
meaning.
11.3 Interaction states
Every meaningful feature should account for:
- Initial loading.
- Empty data.
- Successful action.
- Validation error.
- Persistence failure.
- Network-independent behavior.
- Disabled or unavailable actions.
- Confirmation for destructive actions.
Forms should be quick to complete. Require only essential fields and
make additional details optional. Preserve user input when validation or
persistence fails.
11.4 Motion and accessibility
Use animation to communicate state changes, hierarchy, and continuity.
- Keep motion short and purposeful.
- Respect prefers-reduced-motion.
- Do not make essential information animation-dependent.
- Avoid blocking interaction during decorative animation.
- Ensure keyboard navigation and visible focus.
- Use semantic HTML and accessible labels.
- Give dialogs correct focus behavior.
- Ensure charts have textual or tabular alternatives where practical.
11.5 Responsive and browser testing
Verify the rendered application at representative desktop, tablet, and
mobile viewport sizes.

Do not assume tables, dialogs, sidebars, drag-and-drop, or charts work
on touch devices because they work with a mouse.

Test the actual UI when browser automation or a browser tool is
available. A successful build is not visual verification.
12. Privacy and Security
TrackHire stores sensitive career information, including job history,
recruiter details, email addresses, notes, and interview information.
Treat it as private user data.
12.1 Data minimization
- Collect only information needed for the feature.
- Do not transmit user records to external services.
- Do not add third-party tracking that captures personal records.
- Do not log recruiter emails, message contents, notes, or full backup
  contents.
- Use synthetic data in tests and screenshots.
- Do not commit real personal data or backups.
12.2 Browser security
- Render user-provided text as text, not trusted HTML.
- Avoid unsafe HTML injection APIs.
- Validate URLs before making them clickable.
- Use safe link attributes when opening external pages in a new tab.
- Treat imported JSON and CSV as untrusted.
- Avoid dynamic code execution.
- Keep dependencies updated through deliberate review.
- Apply a restrictive Content Security Policy where compatible with
  the actual deployment architecture.
Do not claim that IndexedDB is encrypted. Browser storage is generally
accessible to scripts running in the same origin and may be accessible
to someone with access to the browser profile.
12.3 External resources
Core functionality should not rely on third-party APIs.

If external resources such as fonts, analytics, error reporting, or
integrations are proposed: - Explain what data leaves the browser. -
Assess whether the resource is necessary. - Prefer local assets for core
UI. - Ask for approval before adding data-transmitting services. -
Ensure offline behavior remains intact where promised.
12.4 Threat-aware import/export
Backups can contain personal data. Do not upload them to external
services for validation, debugging, or analysis. Avoid including their
contents in logs or test output.
13. Performance and Reliability
Design for hundreds or thousands of records without premature
complexity.
- Use indexed queries based on real filters and sort patterns.
- Paginate or virtualize large lists when measurement warrants it.
- Debounce expensive search input.
- Avoid recomputing analytics on every unrelated render.
- Keep chart datasets appropriately aggregated.
- Avoid unnecessary global state updates.
- Avoid loading all records for a simple count if a suitable indexed
  query or aggregate strategy exists.
- Measure before adding caching or complex optimization.
- Handle database quota and write errors.
- Keep the app usable when optional browser capabilities are
  unavailable.
Do not sacrifice correctness or data safety for marginal performance
gains.
14. Testing and Verification
Testing is mandatory. Tests must exercise real behavior and meaningful
failure paths.
14.1 Unit tests
Prioritize pure and critical logic:
- Status transition rules.
- Analytics formulas and denominators.
- Date-range boundaries.
- Follow-up due/overdue calculations.
- Import schema validation.
- Duplicate detection.
- CSV escaping and formula-injection handling.
- Backup serialization and version compatibility.
- Relationship validation.
- Historical activity generation.
14.2 Persistence and integration tests
Test: - Creating, reading, updating, and deleting each core entity. -
Data surviving application reload. - Related-record operations. -
Transaction rollback or failure behavior. - Schema migrations from
previous versions. - Import merge and replacement semantics. - Failed
import preserving existing data. - Storage error handling where it can
be simulated reliably.

Use an appropriate IndexedDB test environment. Do not replace
persistence tests with tests that only assert a mocked function was
called.
14.3 UI and end-to-end tests
Cover important user journeys:
1. Open TrackHire as a first-time user.
2. Create a company.
3. Create an application for that company.
4. Edit its details and status.
5. Add a contact.
6. Record a cold email or LinkedIn DM.
7. Associate outreach with a contact and, where relevant, an
   application.
8. Record a reply.
9. Schedule and complete a follow-up.
10. Add an interview and record its outcome.
11. Verify dashboard metrics and activity history.
12. Refresh and verify persistence.
13. Export a backup.
14. Import the backup into a clean workspace.
15. Verify restored records and relationships.
16. Test destructive actions and cancellation.
17. Verify key workflows at mobile viewport sizes.
18. Verify offline behavior after the app shell is available.
14.4 Required checks
Use the repository's actual scripts and tooling. Run applicable checks
such as:
- Formatting.
- Linting.
- Type checking.
- Unit tests.
- Integration tests.
- End-to-end tests.
- Production build.
Do not invent commands. Inspect package.json, project documentation,
and CI configuration first.
14.5 Honest verification
Report exactly what ran and what happened.

Distinguish: - Implemented. - Automated tests passed. - Manually
verified. - Not tested. - Blocked by environment. - Not implemented.

Never claim a browser flow, offline behavior, migration, or backup round
trip was verified unless it was actually exercised.

Do not weaken tests, delete assertions, or change expected results
merely to get a green run. Fix the underlying issue.
15. Code Review and Bug Hunting
After each meaningful implementation, review the diff as if reviewing
another engineer's pull request.

Look for:
- Incorrect domain assumptions.
- Data loss or migration risks.
- Broken relationships.
- Incorrect analytics.
- Time-zone and date-boundary bugs.
- Race conditions in asynchronous writes.
- Stale UI state.
- Unhandled rejected promises.
- Unsafe import behavior.
- XSS and unsafe URL handling.
- CSV formula injection.
- Storage quota failures.
- Accessibility and keyboard issues.
- Mobile layout regressions.
- Unnecessary dependencies and abstractions.
- Dead code and duplicated logic.
- Regressions in existing workflows.
Fix issues within scope when safe. Explain root causes for significant
bugs. Do not merely list obvious defects that can be corrected
responsibly.
16. Dependencies and Technical Decisions
- Prefer maintained, well-supported dependencies.
- Reuse existing dependencies when appropriate.
- Verify compatibility with the current framework and runtime.
- Review package size and maintenance activity where relevant.
- Consider license and security implications.
- Avoid adding a package for a small utility that can be implemented
  clearly without one.
- Do not upgrade major dependencies as incidental cleanup.
- Do not introduce paid services without approval.
- Prefer local and open-source solutions when they satisfy
  requirements.
For important choices, document: - The problem. - Constraints. - Options
considered. - Trade-offs. - Chosen approach. - Migration or operational
consequences.

Record substantial decisions in docs/DECISIONS.md when that document
exists or is warranted.
17. Git, CI, and Release Safety
Git
- Inspect git status before and after work.
- Preserve uncommitted user changes.
- Keep changes scoped and reviewable.
- Inspect the final diff.
- Do not stage unrelated files.
- Do not commit unless requested or clearly authorized by the user.
- Never commit secrets, local databases, real backups, or personal
  data.
- Use meaningful commit messages when commits are authorized.
CI
Where CI exists, preserve it and extend it carefully. Where setup is
requested or part of the milestone, configure checks appropriate to the
project:
- Dependency installation.
- Formatting and linting.
- Type checking.
- Automated tests.
- Production build.
- Dependency/security checks where practical.
Do not add a complicated CI system for a simple static application
without a clear benefit.
Deployment
TrackHire is expected to be deployable as a static web application if the
chosen architecture supports it.
- Verify the actual build output and hosting requirements.
- Document deployment steps and environment assumptions.
- Do not assume a provider or domain.
- Do not add runtime secrets if the application does not need them.
- Do not deploy, change DNS, or modify live infrastructure without
  explicit approval.
- A local production build is not proof of a successful live
  deployment.
18. OpenCode, Freebuff, and Compatible Agent Workflow
This file is the shared, repository-level baseline. Follow it regardless
of which compatible coding agent is being used.
18.1 General compatibility
- Do not assume a specific agent's slash commands, configuration
  files, model names, tool availability, or subagent features.
- Use the host agent's documented capabilities only after verifying
  they are available.
- Keep project instructions in ordinary Markdown so they remain useful
  across tools.
- Respect additional project-specific instruction files when present.
- Do not create tool-specific configuration unless requested or
  justified by the actual repository setup.
18.2 OpenCode
When operating through OpenCode:
- Follow this AGENTS.md and any more-specific instructions
  discovered by the environment.
- Use available repository, terminal, browser, and test tools only
  when they are actually exposed.
- If subagents are available, delegate bounded investigation or review
  tasks, not uncoordinated edits to shared files.
- Inspect delegated findings and independently verify important
  claims.
- Do not assume a particular OpenCode plugin, MCP server, model, or
  command is configured.
18.3 Freebuff
When operating through Freebuff:
- Treat this file as the project engineering contract wherever the
  environment loads repository instructions.
- Inspect the actual tools and capabilities exposed by the running
  environment.
- Use the same repository-first, plan-first, test-and-review workflow.
- Do not assume OpenCode-specific commands or configuration are
  available.
- If Freebuff does not automatically load this file, explicitly read
  it at the beginning of the task when repository access permits.
18.4 Other coding agents
For any other agent:
- Read this file before making changes.
- Respect the repository's instruction hierarchy.
- Do not rely on conversation memory as the only source of project
  truth.
- Leave the repository in a state another agent can understand and
  continue.
18.5 Skills, tools, and subagents
Before complex work: - Inspect available skills and tools. - Read
relevant skill instructions before using them. - Use specialized tools
only when they materially help. - Delegate independent research, test
review, or code review when supported. - Do not delegate conflicting
edits to the same files. - Review all delegated changes. - Never claim
to have used an unavailable or unexecuted tool.
19. Autonomous Development Workflow
For each task or implementation phase:
1. Understand: Read requirements, project instructions, and
   relevant code.
2. Inspect: Check repository state, dependencies, and existing
   behavior.
3. Plan: Define a bounded implementation and acceptance criteria.
4. Test design: Identify tests before or alongside implementation.
5. Implement: Make the smallest complete change that satisfies the
   requirement.
6. Verify: Run relevant tests and checks.
7. Debug: Investigate failures and fix root causes.
8. Review: Inspect the diff for correctness, security,
   maintainability, and regressions.
9. Validate UX: Exercise the actual UI and responsive behavior when
   relevant tools are available.
10. Document: Update project docs and progress records where needed.
11. Report: Summarize what changed and what was actually verified.
12. Continue: Move to the next agreed task when prerequisites are
    met.
Do not stop after producing code if the requested task includes testing,
debugging, or verification and those steps are available.

Do not continue into unrelated scope merely because the agent is
operating autonomously.
Stop and ask before
- Irreversible data deletion or destructive migrations.
- Replacing or invalidating user backups.
- Introducing remote data storage or transmission.
- Adding paid services or creating costs.
- Changing the no-login/local-first product promise.
- Exposing secrets or weakening security controls.
- Deploying to production or changing live infrastructure.
- Making a major product decision that contradicts established
  requirements.
Routine, reversible engineering decisions do not require user approval.
20. Documentation and Context Continuity
Keep documentation aligned with the real implementation.

Useful documents may include:
  Document                            Responsibility
  README.md                         Product overview, setup, scripts,
and usage

  MASTER.md                         Product requirements and feature
specification

  docs/IMPLEMENTATION_PLAN.md       Phases, acceptance criteria, and
progress

  docs/DECISIONS.md                 Important architecture and product
decisions

  docs/ARCHITECTURE.md              Actual architecture and data flow

  docs/DATA_MODEL.md                Entity relationships and
persistence rules

  docs/BACKUP_FORMAT.md             Versioned backup and migration
contract
CHANGELOG.md                      User-visible changes when release
tracking is needed
Do not create every document as empty boilerplate. Add or update
documents when there is meaningful, verified information to record.
Previous sessions and context
Conversation history may or may not be available to a coding agent.
- Do not claim to have read previous sessions unless they are actually
  accessible.
- Search available project notes or session history only when the
  environment provides such a capability.
- Treat repository files and recorded decisions as more reliable than
  vague recollection.
- Do not assume an earlier assistant response created a file in the
  current repository.
- If a prior decision cannot be verified, label it as unknown and
  investigate the current code before acting.
A new agent should be able to continue from repository documentation,
source code, Git history, and tests without depending on the previous
agent's hidden context.
21. Progress and Completion Reports
After each substantial task or phase, provide a concise report with:
1. Scope: What task or phase was addressed.
2. Implementation: What changed and why.
3. Files: Important files created, modified, or removed.
4. Decisions: Relevant technical or product decisions.
5. Tests: Exact checks executed and actual results.
6. Verification: What was manually or browser-verified.
7. Review: Important defects found and corrected.
8. Limitations: What remains incomplete, untested, or blocked.
9. Documentation: What was updated.
10. Next step: The next logical task.
Never fabricate: - Test results. - Browser verification. -
Screenshots. - Performance measurements. - Security audit results. -
Deployment status. - Feature completeness.

Be direct about failures. A truthful blocked report is better than a
false success report.
22. Definition of Done
A feature is complete only when all applicable conditions are met:
- Its behavior matches an explicit requirement.
- The implementation fits the existing architecture.
- Input validation and error handling are present.
- Persistence behavior is correct.
- Important normal and failure cases are tested.
- Existing functionality has not regressed.
- Accessibility and responsive behavior have been considered.
- No known critical or high-impact issue remains unresolved.
- Relevant formatting, lint, type, test, and build checks pass.
- The diff has been reviewed.
- Documentation reflects the actual implementation.
- Any unverified behavior or limitation is clearly reported.
For data-related features, additional requirements apply:
- No silent data loss.
- Relationships remain valid.
- Migrations preserve existing records.
- Backup and restore behavior is tested where relevant.
- Destructive actions require clear user intent and confirmation.
A page that renders, a button that animates, or a build that succeeds
does not by itself mean the feature is complete.
23. First Task in an Unfamiliar TrackHire Repository
When first entering the repository, do not immediately build the whole
product.

Perform a read-only reconnaissance pass first:
1. Inspect the repository tree and Git status.
2. Read this file and all relevant project documentation.
3. Identify whether an implementation already exists.
4. Inspect package manifests, dependencies, scripts, and build
   configuration.
5. Identify the current UI, routing, state, and persistence
   architecture.
6. Identify implemented features versus planned features.
7. Inspect existing tests and run safe baseline checks where practical.
8. Identify data-loss, privacy, accessibility, and architectural risks.
9. Compare the implementation with the established TrackHire product
   requirements.
10. Produce a concise repository assessment and prioritized
    implementation plan.
Do not rewrite the project or install dependencies during this initial
assessment unless explicitly requested.

If no implementation exists, propose a minimal foundation consistent
with the local-first requirements. Confirm genuinely unresolved product
decisions before making irreversible architectural commitments.
Final Operating Principle
Think like the engineer responsible for maintaining TrackHire after
launch.

Understand before changing. Preserve user data. Prefer simple, durable
designs. Make the interface genuinely useful. Test real behavior. Review
your own work. Document decisions. Be honest about what is and is not
verified.

The goal is not to generate the most code. The goal is to build and
maintain a reliable product that job seekers can trust with their work.