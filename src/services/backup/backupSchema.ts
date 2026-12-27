import { z } from 'zod'
import { isDateOnly } from '@/lib/dates'
import {
  DEFAULT_SEARCH_COUNTS,
  MAX_SEARCH_COUNT,
  type SearchCounts,
} from '@/features/landing/searchCounts'
import {
  ACTIVITY_ENTITY_TYPES,
  APPLICATION_STATUSES,
  EMPLOYMENT_TYPES,
  INTERVIEW_TYPES,
  OUTREACH_TYPES,
  RESPONSE_STATUSES,
  THEMES,
  WORK_ARRANGEMENTS,
  type ActivityEvent,
  type Application,
  type Company,
  type Contact,
  type FollowUp,
  type Interview,
  type Outreach,
  type Preference,
  type ResumeVersion,
} from '@/types/domain'

/**
 * TrackHire backup format v1. The full contract is documented in docs/BACKUP_FORMAT.md.
 * Validation is strict: unknown fields are rejected so typos and foreign files fail
 * before any user data changes.
 */
export const BACKUP_FORMAT = 'trackhire-backup'
export const BACKUP_FORMAT_VERSION = 1
export const BACKUP_SCHEMA_VERSION = 1
export const APP_VERSION = '0.1.0'
/** Maximum size of a backup file that TrackHire will read. */
export const MAX_BACKUP_FILE_BYTES = 25 * 1024 * 1024

export const BACKUP_DATA_KEYS = [
  'companies',
  'applications',
  'contacts',
  'outreach',
  'interviews',
  'followUps',
  'resumeVersions',
  'activityEvents',
  'preferences',
] as const
export type BackupDataKey = (typeof BACKUP_DATA_KEYS)[number]

export interface BackupData {
  companies: Company[]
  applications: Application[]
  contacts: Contact[]
  outreach: Outreach[]
  interviews: Interview[]
  followUps: FollowUp[]
  resumeVersions: ResumeVersion[]
  activityEvents: ActivityEvent[]
  preferences: Preference[]
  searchCounts: SearchCounts
}

/** Entity tables only (preferences are settings, not user records). */
export const BACKUP_RECORD_KEYS = BACKUP_DATA_KEYS.filter(
  (key) => key !== 'preferences',
) as Exclude<BackupDataKey, 'preferences'>[]

export interface BackupFile {
  format: typeof BACKUP_FORMAT
  formatVersion: typeof BACKUP_FORMAT_VERSION
  schemaVersion: typeof BACKUP_SCHEMA_VERSION
  exportedAt: string
  appVersion: string
  data: BackupData
}

const ISO_INSTANT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/

/** True for an ISO 8601 UTC instant such as 2026-12-26T10:15:00.000Z. */
export function isIsoInstant(value: string): boolean {
  return ISO_INSTANT_RE.test(value) && !Number.isNaN(Date.parse(value))
}

const id = z.string().min(1).max(200)
const timestamp = z.string().refine(isIsoInstant, 'Use an ISO 8601 UTC timestamp.')
const dateOnly = z.string().refine(isDateOnly, 'Use a date in YYYY-MM-DD format.')
const requiredText = (max: number) =>
  z
    .string()
    .max(max)
    .refine((value) => value.trim().length > 0, 'Must not be blank.')
const optionalText = (max: number) => z.string().max(max).optional()
const httpLink = optionalText(1000)

const companySchema = z
  .object({
    id,
    name: requiredText(120),
    website: httpLink,
    linkedinUrl: httpLink,
    industry: optionalText(100),
    location: optionalText(150),
    notes: optionalText(5000),
    createdAt: timestamp,
    updatedAt: timestamp,
  })
  .strict()

const applicationSchema = z
  .object({
    id,
    companyId: id,
    position: requiredText(150),
    jobUrl: httpLink,
    location: optionalText(150),
    workArrangement: z.enum(WORK_ARRANGEMENTS).optional(),
    employmentType: z.enum(EMPLOYMENT_TYPES).optional(),
    salary: z.number().finite().min(0).max(1_000_000_000).optional(),
    currency: z
      .string()
      .regex(/^[A-Za-z]{3}$/, 'Use a 3-letter currency code.')
      .optional(),
    applicationDate: dateOnly,
    source: optionalText(100),
    status: z.enum(APPLICATION_STATUSES),
    resumeVersionId: id.optional(),
    notes: optionalText(5000),
    createdAt: timestamp,
    updatedAt: timestamp,
  })
  .strict()

const contactSchema = z
  .object({
    id,
    companyId: id.optional(),
    name: requiredText(150),
    designation: optionalText(120),
    email: optionalText(254),
    linkedinUrl: httpLink,
    phone: optionalText(40),
    notes: optionalText(5000),
    createdAt: timestamp,
    updatedAt: timestamp,
  })
  .strict()

const outreachSchema = z
  .object({
    id,
    companyId: id,
    contactId: id.optional(),
    applicationId: id.optional(),
    type: z.enum(OUTREACH_TYPES),
    sentAt: dateOnly.optional(),
    subject: optionalText(200),
    messageNotes: optionalText(5000),
    responseStatus: z.enum(RESPONSE_STATUSES),
    respondedAt: dateOnly.optional(),
    followUpDate: dateOnly.optional(),
    createdAt: timestamp,
    updatedAt: timestamp,
  })
  .strict()
  .superRefine((record, ctx) => {
    if (record.responseStatus !== 'Not Sent' && !record.sentAt) {
      ctx.addIssue({
        code: 'custom',
        path: ['sentAt'],
        message: 'A sent outreach record needs a sent date.',
      })
    }
  })

const checklistItemSchema = z
  .object({
    id: z.string().min(1).max(100),
    label: requiredText(200),
    done: z.boolean(),
  })
  .strict()

const interviewSchema = z
  .object({
    id,
    applicationId: id,
    round: requiredText(100),
    type: z.enum(INTERVIEW_TYPES),
    scheduledAt: timestamp,
    interviewer: optionalText(150),
    meetingUrl: httpLink,
    preparationNotes: optionalText(5000),
    questionsAsked: optionalText(5000),
    feedback: optionalText(5000),
    outcome: optionalText(150),
    checklist: z.array(checklistItemSchema).max(100),
    createdAt: timestamp,
    updatedAt: timestamp,
  })
  .strict()

const followUpSchema = z
  .object({
    id,
    applicationId: id.optional(),
    outreachId: id.optional(),
    title: requiredText(200),
    dueAt: dateOnly,
    status: z.enum(['pending', 'completed', 'cancelled']),
    notes: optionalText(5000),
    completedAt: timestamp.optional(),
    createdAt: timestamp,
    updatedAt: timestamp,
  })
  .strict()

const resumeVersionSchema = z
  .object({
    id,
    name: requiredText(120),
    description: optionalText(5000),
    createdAt: timestamp,
    updatedAt: timestamp,
  })
  .strict()

const activityEventSchema = z
  .object({
    id,
    entityType: z.enum(ACTIVITY_ENTITY_TYPES),
    entityId: id,
    eventType: requiredText(100),
    description: requiredText(2000),
    occurredAt: timestamp,
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .strict()

const searchCountSchema = z.number().int().min(0).max(MAX_SEARCH_COUNT)

const searchCountsSchema = z
  .object({
    applied: searchCountSchema,
    outreach: searchCountSchema,
    replied: searchCountSchema,
    interviews: searchCountSchema,
    rejected: searchCountSchema,
    offers: searchCountSchema,
  })
  .strict()

const preferenceSchema = z
  .object({
    key: requiredText(100),
    value: z.unknown(),
  })
  .strict()
  .superRefine((preference, ctx) => {
    if (preference.key === 'theme') {
      if (!(THEMES as readonly unknown[]).includes(preference.value)) {
        ctx.addIssue({
          code: 'custom',
          path: ['value'],
          message: `Theme must be one of: ${THEMES.join(', ')}.`,
        })
      }
    }
    if (preference.key === 'lastBackupAt') {
      if (typeof preference.value !== 'string' || !isIsoInstant(preference.value)) {
        ctx.addIssue({
          code: 'custom',
          path: ['value'],
          message: 'Last backup time must be an ISO 8601 UTC timestamp.',
        })
      }
    }
  })

export const backupDataSchema = z
  .object({
    companies: z.array(companySchema),
    applications: z.array(applicationSchema),
    contacts: z.array(contactSchema),
    outreach: z.array(outreachSchema),
    interviews: z.array(interviewSchema),
    followUps: z.array(followUpSchema),
    resumeVersions: z.array(resumeVersionSchema),
    activityEvents: z.array(activityEventSchema),
    preferences: z.array(preferenceSchema),
    searchCounts: searchCountsSchema.default(() => ({ ...DEFAULT_SEARCH_COUNTS })),
  })
  .strict()

export const backupFileSchema = z
  .object({
    format: z.literal(BACKUP_FORMAT),
    formatVersion: z.literal(BACKUP_FORMAT_VERSION),
    schemaVersion: z.literal(BACKUP_SCHEMA_VERSION),
    exportedAt: timestamp,
    appVersion: requiredText(50),
    data: backupDataSchema,
  })
  .strict()

/** Maximum number of issues returned to the UI; the rest are counted in the message. */
const MAX_REPORTED_ISSUES = 20

export function summarizeIssues(issues: string[]): string[] {
  if (issues.length <= MAX_REPORTED_ISSUES) return issues
  return [
    ...issues.slice(0, MAX_REPORTED_ISSUES),
    `…and ${issues.length - MAX_REPORTED_ISSUES} more issue${issues.length - MAX_REPORTED_ISSUES === 1 ? '' : 's'}.`,
  ]
}

function formatZodIssues(issues: z.core.$ZodIssue[]): string[] {
  return issues.map((issue) => {
    const path = issue.path.length > 0 ? issue.path.join('.') : 'backup'
    return `${path}: ${issue.message}`
  })
}

/**
 * Checks duplicate IDs, duplicate company names, duplicate preference keys, and
 * references between records. Activity event entity references are not checked
 * because events are kept as history after an entity is deleted.
 */
export function validateBackupIntegrity(data: BackupData): string[] {
  const issues: string[] = []

  const checkDuplicateIds = (key: BackupDataKey) => {
    const seen = new Set<string>()
    const reported = new Set<string>()
    data[key].forEach((record, index) => {
      const field = key === 'preferences' ? 'key' : 'id'
      const value = String((record as unknown as Record<string, unknown>)[field])
      // Zod has already checked the shape, so the value is a string here.
      const recordId = value
      if (seen.has(recordId) && !reported.has(recordId)) {
        reported.add(recordId)
        issues.push(`${key}[${index}]: duplicate ${field} "${recordId}".`)
      }
      seen.add(recordId)
    })
  }
  for (const key of BACKUP_DATA_KEYS) checkDuplicateIds(key)

  const companyIds = new Set(data.companies.map((company) => company.id))
  const companyNames = new Map<string, string>()
  data.companies.forEach((company, index) => {
    const name = company.name.trim().toLowerCase()
    const existing = companyNames.get(name)
    if (existing !== undefined) {
      issues.push(
        `companies[${index}] ("${company.name}"): duplicate company name (also used by ID "${existing}").`,
      )
    } else {
      companyNames.set(name, company.id)
    }
  })
  const applicationIds = new Set(data.applications.map((application) => application.id))
  const contactIds = new Set(data.contacts.map((contact) => contact.id))
  const outreachIds = new Set(data.outreach.map((record) => record.id))
  const resumeIds = new Set(data.resumeVersions.map((resume) => resume.id))

  data.applications.forEach((application, index) => {
    if (!companyIds.has(application.companyId)) {
      issues.push(
        `applications[${index}] (${application.id}): company "${application.companyId}" does not exist in this backup.`,
      )
    }
    if (application.resumeVersionId && !resumeIds.has(application.resumeVersionId)) {
      issues.push(
        `applications[${index}] (${application.id}): resume version "${application.resumeVersionId}" does not exist in this backup.`,
      )
    }
  })
  data.contacts.forEach((contact, index) => {
    if (contact.companyId && !companyIds.has(contact.companyId)) {
      issues.push(
        `contacts[${index}] (${contact.id}): company "${contact.companyId}" does not exist in this backup.`,
      )
    }
  })
  data.outreach.forEach((record, index) => {
    if (!companyIds.has(record.companyId)) {
      issues.push(
        `outreach[${index}] (${record.id}): company "${record.companyId}" does not exist in this backup.`,
      )
    }
    if (record.contactId && !contactIds.has(record.contactId)) {
      issues.push(
        `outreach[${index}] (${record.id}): contact "${record.contactId}" does not exist in this backup.`,
      )
    }
    if (record.applicationId && !applicationIds.has(record.applicationId)) {
      issues.push(
        `outreach[${index}] (${record.id}): application "${record.applicationId}" does not exist in this backup.`,
      )
    }
  })
  data.interviews.forEach((interview, index) => {
    if (!applicationIds.has(interview.applicationId)) {
      issues.push(
        `interviews[${index}] (${interview.id}): application "${interview.applicationId}" does not exist in this backup.`,
      )
    }
  })
  data.followUps.forEach((followUp, index) => {
    if (followUp.applicationId && !applicationIds.has(followUp.applicationId)) {
      issues.push(
        `followUps[${index}] (${followUp.id}): application "${followUp.applicationId}" does not exist in this backup.`,
      )
    }
    if (followUp.outreachId && !outreachIds.has(followUp.outreachId)) {
      issues.push(
        `followUps[${index}] (${followUp.id}): outreach "${followUp.outreachId}" does not exist in this backup.`,
      )
    }
  })

  return issues
}

export type BackupParseErrorCode =
  | 'TOO_LARGE'
  | 'INVALID_JSON'
  | 'NOT_A_BACKUP'
  | 'UNSUPPORTED_VERSION'
  | 'NEWER_SCHEMA'
  | 'INVALID_DATA'
  | 'INVALID_REFERENCES'

export type BackupParseResult =
  | { ok: true; backup: BackupFile }
  | { ok: false; code: BackupParseErrorCode; message: string; issues?: string[] }

function fail(
  code: BackupParseErrorCode,
  message: string,
  issues?: string[],
): BackupParseResult {
  return issues && issues.length > 0
    ? { ok: false, code, message, issues: summarizeIssues(issues) }
    : { ok: false, code, message }
}

/**
 * Parses and validates backup text as untrusted input. Checks size, JSON syntax,
 * format identifier, format and schema versions, every record, duplicate IDs,
 * and references. Never changes a database.
 */
export function parseBackupText(
  text: string,
  options: { maxBytes?: number } = {},
): BackupParseResult {
  const maxBytes = options.maxBytes ?? MAX_BACKUP_FILE_BYTES
  const byteLength = new TextEncoder().encode(text).length
  if (byteLength > maxBytes) {
    return fail(
      'TOO_LARGE',
      `This file is larger than the ${Math.round(maxBytes / (1024 * 1024))} MB limit for backup files.`,
    )
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return fail('INVALID_JSON', 'This file is not valid JSON. Choose a backup exported by TrackHire.')
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return fail('NOT_A_BACKUP', 'This file is not a TrackHire backup.')
  }
  const header = parsed as Record<string, unknown>

  if (header.format !== BACKUP_FORMAT) {
    return fail(
      'NOT_A_BACKUP',
      `This file is not a TrackHire backup. It must have "format": "${BACKUP_FORMAT}".`,
    )
  }

  const formatVersion = header.formatVersion
  if (typeof formatVersion !== 'number' || !Number.isInteger(formatVersion) || formatVersion < 1) {
    return fail('UNSUPPORTED_VERSION', 'The backup has a missing or invalid format version.')
  }
  if (formatVersion > BACKUP_FORMAT_VERSION) {
    return fail(
      'UNSUPPORTED_VERSION',
      `This backup uses format version ${formatVersion}, but this version of TrackHire reads format version ${BACKUP_FORMAT_VERSION}. Update TrackHire before importing.`,
    )
  }
  if (formatVersion !== BACKUP_FORMAT_VERSION) {
    return fail(
      'UNSUPPORTED_VERSION',
      `Backup format version ${formatVersion} is not supported. This version of TrackHire reads format version ${BACKUP_FORMAT_VERSION}.`,
    )
  }

  const schemaVersion = header.schemaVersion
  if (typeof schemaVersion !== 'number' || !Number.isInteger(schemaVersion) || schemaVersion < 1) {
    return fail('UNSUPPORTED_VERSION', 'The backup has a missing or invalid schema version.')
  }
  if (schemaVersion > BACKUP_SCHEMA_VERSION) {
    return fail(
      'NEWER_SCHEMA',
      `This backup uses schema version ${schemaVersion}, but this version of TrackHire supports schema version ${BACKUP_SCHEMA_VERSION}. Update TrackHire before importing.`,
    )
  }
  if (schemaVersion !== BACKUP_SCHEMA_VERSION) {
    return fail(
      'UNSUPPORTED_VERSION',
      `Backup schema version ${schemaVersion} is not supported. This version of TrackHire reads schema version ${BACKUP_SCHEMA_VERSION}.`,
    )
  }

  let sanitized = parsed
  if (typeof header.data === 'object' && header.data !== null && !Array.isArray(header.data)) {
    const data = { ...(header.data as Record<string, unknown>) }
    if ('goals' in data) {
      delete data.goals
      sanitized = { ...header, data }
    }
  }

  const result = backupFileSchema.safeParse(sanitized)
  if (!result.success) {
    return fail(
      'INVALID_DATA',
      'Some records in this backup are not valid. Nothing was changed.',
      formatZodIssues(result.error.issues),
    )
  }

  const backup = result.data as BackupFile
  const integrityIssues = validateBackupIntegrity(backup.data)
  if (integrityIssues.length > 0) {
    return fail(
      'INVALID_REFERENCES',
      'This backup contains duplicate IDs or links to missing records. Nothing was changed.',
      integrityIssues,
    )
  }

  return { ok: true, backup }
}
