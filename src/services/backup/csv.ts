import {
  DEFAULT_SEARCH_COUNTS,
  type SearchCounts,
} from '@/features/landing/searchCounts'
import type {
  Application,
  Company,
  Contact,
  Interview,
  ISODate,
  Outreach,
  ResumeVersion,
  SavedLink,
} from '@/types/domain'
import { describeLink, followUpDateFrom } from '@/lib/links'

/**
 * CSV exports for spreadsheets. Rules:
 * - UTF-8 with a byte order mark and CRLF line endings.
 * - Every cell is enclosed in double quotes; inner quotes are doubled.
 * - Formula injection protection: text that starts with =, +, -, @, tab, or
 *   carriage return gets a leading apostrophe so spreadsheets treat it as text.
 * - Columns are stable and documented in docs/BACKUP_FORMAT.md.
 */

const BOM = '\uFEFF'
const FORMULA_START = /^[=+\-@\t\r]/

/** Makes a value safe to show in a spreadsheet cell, before quoting. */
export function neutralizeCsvValue(value: unknown): string {
  if (value === null || value === undefined) return ''
  const text = String(value)
  return FORMULA_START.test(text) ? `'${text}` : text
}

export function csvCell(value: unknown): string {
  const text = neutralizeCsvValue(value)
  return `"${text.replace(/"/g, '""')}"`
}

export function toCsv(headers: readonly string[], rows: readonly unknown[][]): string {
  const lines = [
    headers.map(csvCell).join(','),
    ...rows.map((row) => row.map(csvCell).join(',')),
  ]
  return `${BOM}${lines.join('\r\n')}\r\n`
}

export type CsvKind =
  | 'applications'
  | 'outreach'
  | 'contacts'
  | 'interviews'
  | 'counters'
  | 'savedLinks'

export interface CsvExport {
  kind: CsvKind
  filename: string
  content: string
  /** Data rows, not counting the header row. */
  rowCount: number
}

export interface CsvSourceData {
  companies: Company[]
  applications: Application[]
  contacts: Contact[]
  outreach: Outreach[]
  interviews: Interview[]
  resumeVersions: ResumeVersion[]
  savedLinks?: SavedLink[]
  searchCounts?: SearchCounts
}

export const CSV_HEADERS = {
  applications: [
    'Company',
    'Position',
    'Job URL',
    'Location',
    'Work arrangement',
    'Employment type',
    'Salary',
    'Currency',
    'Application date',
    'Source',
    'Status',
    'Resume version',
    'Notes',
    'Created at',
    'Updated at',
  ],
  outreach: [
    'Company',
    'Contact',
    'Contact email',
    'Contact designation',
    'Application',
    'Outreach type',
    'Date sent',
    'Subject',
    'Message notes',
    'Response status',
    'Responded date',
    'Follow-up date',
    'Created at',
    'Updated at',
  ],
  contacts: ['Name', 'Designation', 'Company', 'Email', 'LinkedIn URL', 'Phone', 'Notes', 'Created at', 'Updated at'],
  interviews: [
    'Company',
    'Position',
    'Round',
    'Interview type',
    'Scheduled at',
    'Interviewer',
    'Meeting URL',
    'Preparation notes',
    'Questions asked',
    'Feedback',
    'Outcome',
    'Preparation tasks',
    'Created at',
    'Updated at',
  ],
  counters: [
    'Jobs applied',
    'Cold DMs & emails',
    'People replied',
    'Interviews',
    'Rejected',
    'Offers',
  ],
  savedLinks: ['Type', 'Site', 'Link', 'Saved date', 'Follow-up days', 'Follow-up date'],
} as const

function companyNames(companies: Company[]): Map<string, string> {
  return new Map(companies.map((company) => [company.id, company.name]))
}

function rowCount(rows: unknown[][]): number {
  return rows.length
}

export function buildApplicationsCsv(
  data: Pick<CsvSourceData, 'applications' | 'companies' | 'resumeVersions'>,
  today: ISODate,
): CsvExport {
  const companies = companyNames(data.companies)
  const resumes = new Map(data.resumeVersions.map((resume) => [resume.id, resume.name]))
  const rows = data.applications.map((application) => [
    companies.get(application.companyId) ?? '',
    application.position,
    application.jobUrl ?? '',
    application.location ?? '',
    application.workArrangement ?? '',
    application.employmentType ?? '',
    application.salary ?? '',
    application.currency ?? '',
    application.applicationDate,
    application.source ?? '',
    application.status,
    application.resumeVersionId ? (resumes.get(application.resumeVersionId) ?? '') : '',
    application.notes ?? '',
    application.createdAt,
    application.updatedAt,
  ])
  return {
    kind: 'applications',
    filename: `trackhire-applications-${today}.csv`,
    content: toCsv(CSV_HEADERS.applications, rows),
    rowCount: rowCount(rows),
  }
}

export function buildOutreachCsv(
  data: Pick<CsvSourceData, 'outreach' | 'companies' | 'contacts' | 'applications'>,
  today: ISODate,
): CsvExport {
  const companies = companyNames(data.companies)
  const contacts = new Map(data.contacts.map((contact) => [contact.id, contact]))
  const applications = new Map(data.applications.map((application) => [application.id, application]))
  const rows = data.outreach.map((record) => {
    const contact = record.contactId ? contacts.get(record.contactId) : undefined
    const application = record.applicationId ? applications.get(record.applicationId) : undefined
    const applicationLabel = application
      ? `${application.position} (${companies.get(application.companyId) ?? 'Unknown company'})`
      : ''
    return [
      companies.get(record.companyId) ?? '',
      contact?.name ?? '',
      contact?.email ?? '',
      contact?.designation ?? '',
      applicationLabel,
      record.type,
      record.sentAt ?? '',
      record.subject ?? '',
      record.messageNotes ?? '',
      record.responseStatus,
      record.respondedAt ?? '',
      record.followUpDate ?? '',
      record.createdAt,
      record.updatedAt,
    ]
  })
  return {
    kind: 'outreach',
    filename: `trackhire-outreach-${today}.csv`,
    content: toCsv(CSV_HEADERS.outreach, rows),
    rowCount: rowCount(rows),
  }
}

export function buildContactsCsv(
  data: Pick<CsvSourceData, 'contacts' | 'companies'>,
  today: ISODate,
): CsvExport {
  const companies = companyNames(data.companies)
  const rows = data.contacts.map((contact) => [
    contact.name,
    contact.designation ?? '',
    contact.companyId ? (companies.get(contact.companyId) ?? '') : '',
    contact.email ?? '',
    contact.linkedinUrl ?? '',
    contact.phone ?? '',
    contact.notes ?? '',
    contact.createdAt,
    contact.updatedAt,
  ])
  return {
    kind: 'contacts',
    filename: `trackhire-contacts-${today}.csv`,
    content: toCsv(CSV_HEADERS.contacts, rows),
    rowCount: rowCount(rows),
  }
}

export function buildInterviewsCsv(
  data: Pick<CsvSourceData, 'interviews' | 'applications' | 'companies'>,
  today: ISODate,
): CsvExport {
  const companies = companyNames(data.companies)
  const applications = new Map(data.applications.map((application) => [application.id, application]))
  const rows = data.interviews.map((interview) => {
    const application = applications.get(interview.applicationId)
    const checklist = interview.checklist
      .map((item) => `${item.label}: ${item.done ? 'done' : 'pending'}`)
      .join('; ')
    return [
      application ? (companies.get(application.companyId) ?? '') : '',
      application?.position ?? '',
      interview.round,
      interview.type,
      interview.scheduledAt,
      interview.interviewer ?? '',
      interview.meetingUrl ?? '',
      interview.preparationNotes ?? '',
      interview.questionsAsked ?? '',
      interview.feedback ?? '',
      interview.outcome ?? '',
      checklist,
      interview.createdAt,
      interview.updatedAt,
    ]
  })
  return {
    kind: 'interviews',
    filename: `trackhire-interviews-${today}.csv`,
    content: toCsv(CSV_HEADERS.interviews, rows),
    rowCount: rowCount(rows),
  }
}

export function buildCountersCsv(
  data: Pick<CsvSourceData, 'searchCounts'>,
  today: ISODate,
): CsvExport {
  const counts = data.searchCounts ?? DEFAULT_SEARCH_COUNTS
  const rows = [
    [
      counts.applied,
      counts.outreach,
      counts.replied,
      counts.interviews,
      counts.rejected,
      counts.offers,
    ],
  ]
  return {
    kind: 'counters',
    filename: `trackhire-counters-${today}.csv`,
    content: toCsv(CSV_HEADERS.counters, rows),
    rowCount: rowCount(rows),
  }
}

export function buildSavedLinksCsv(
  data: Pick<CsvSourceData, 'savedLinks'>,
  today: ISODate,
): CsvExport {
  const links = data.savedLinks ?? []
  const rows = links.map((link) => {
    const { host } = describeLink(link.url)
    const savedOn = link.createdAt.slice(0, 10)
    const due =
      link.kind === 'coldDm' ? followUpDateFrom(link.createdAt, link.followUpDays) : null
    return [
      link.kind === 'coldDm' ? 'Cold DM' : 'Job portal',
      host,
      link.url,
      savedOn,
      link.kind === 'coldDm' && link.followUpDays ? link.followUpDays : '',
      due ?? '',
    ]
  })
  return {
    kind: 'savedLinks',
    filename: `trackhire-saved-links-${today}.csv`,
    content: toCsv(CSV_HEADERS.savedLinks, rows),
    rowCount: rowCount(rows),
  }
}

/** Builds one CSV export by kind from a full data snapshot. */
export function buildCsvExport(
  kind: CsvKind,
  data: CsvSourceData,
  today: ISODate,
): CsvExport {
  switch (kind) {
    case 'applications':
      return buildApplicationsCsv(data, today)
    case 'outreach':
      return buildOutreachCsv(data, today)
    case 'contacts':
      return buildContactsCsv(data, today)
    case 'interviews':
      return buildInterviewsCsv(data, today)
    case 'counters':
      return buildCountersCsv(data, today)
    case 'savedLinks':
      return buildSavedLinksCsv(data, today)
  }
}
