import { z } from 'zod'
import { MAX_FOLLOW_UP_DAYS, MAX_LINK_LENGTH, normalizeLinkUrl } from '@/lib/links'
import {
  DEFAULT_SEARCH_COUNTS,
  MAX_SEARCH_COUNT,
  type SearchCounts,
} from '@/features/landing/searchCounts'
import type { SavedLink } from '@/types/domain'

/**
 * TrackHire backup format v1. The full contract is documented in docs/BACKUP_FORMAT.md.
 * Validation is strict: unknown fields are rejected so typos and foreign files fail
 * before any user data changes.
 *
 * Exports contain only home-page counters and saved links: job portal links always,
 * and cold DM links only when the user chooses to include them.
 */
export const BACKUP_FORMAT = 'trackhire-backup'
export const BACKUP_FORMAT_VERSION = 1
export const BACKUP_SCHEMA_VERSION = 1
export const APP_VERSION = '0.1.0'
/** Maximum size of a backup file that TrackHire will read. */
export const MAX_BACKUP_FILE_BYTES = 25 * 1024 * 1024

export const BACKUP_DATA_KEYS = ['savedLinks'] as const
export type BackupDataKey = (typeof BACKUP_DATA_KEYS)[number]

export interface BackupData {
  savedLinks: SavedLink[]
  searchCounts: SearchCounts
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT
  formatVersion: typeof BACKUP_FORMAT_VERSION
  schemaVersion: typeof BACKUP_SCHEMA_VERSION
  exportedAt: string
  appVersion: string
  data: BackupData
}

const ISO_INSTANT_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?Z$/

/** True for a real ISO 8601 UTC instant such as 2026-12-26T10:15:00.000Z. */
export function isIsoInstant(value: string): boolean {
  const match = ISO_INSTANT_RE.exec(value)
  if (!match) return false
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, msText] = match
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  const hour = Number(hourText)
  const minute = Number(minuteText)
  const second = Number(secondText)
  if (hour > 23 || minute > 59 || second > 59) return false

  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  date.setUTCHours(hour, minute, second, msText ? Number(msText.padEnd(3, '0')) : 0)
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

const id = z.string().min(1).max(200)
const timestamp = z.string().refine(isIsoInstant, 'Use an ISO 8601 UTC timestamp.')
const requiredText = (max: number) =>
  z
    .string()
    .max(max)
    .refine((value) => value.trim().length > 0, 'Must not be blank.')

const savedLinkSchema = z
  .object({
    id,
    kind: z.enum(['jobPortal', 'coldDm']),
    url: z
      .string()
      .max(MAX_LINK_LENGTH)
      .refine(
        (value) => normalizeLinkUrl(value) === value,
        'Use a normalized http or https link, the same form TrackHire saves.',
      ),
    followUpDays: z.number().int().min(1).max(MAX_FOLLOW_UP_DAYS).optional(),
    followUpDone: z.boolean().optional(),
    createdAt: timestamp,
    updatedAt: timestamp,
  })
  .strict()
  .superRefine((link, ctx) => {
    if (link.kind === 'jobPortal' && link.followUpDays !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['followUpDays'],
        message: 'Only cold DM links can have follow-up days.',
      })
    }
    if (link.kind === 'jobPortal' && link.followUpDone !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['followUpDone'],
        message: 'Only cold DM links can have a follow-up done mark.',
      })
    }
  })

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

export const backupDataSchema = z
  .object({
    savedLinks: z.array(savedLinkSchema).default(() => []),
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

/** Validates the full backup shape before service-level writes. */
export function validateBackupFile(value: unknown): string[] {
  const result = backupFileSchema.safeParse(value)
  return result.success ? [] : formatZodIssues(result.error.issues)
}

/** Checks duplicate IDs and duplicate links within the same kind. */
export function validateBackupIntegrity(data: BackupData): string[] {
  const issues: string[] = []
  const seenIds = new Set<string>()
  const reportedIds = new Set<string>()
  const seenUrls = new Set<string>()

  data.savedLinks.forEach((link, index) => {
    if (seenIds.has(link.id) && !reportedIds.has(link.id)) {
      reportedIds.add(link.id)
      issues.push(`savedLinks[${index}]: duplicate id "${link.id}".`)
    }
    seenIds.add(link.id)

    const urlKey = `${link.kind}|${link.url}`
    if (seenUrls.has(urlKey)) {
      issues.push(`savedLinks[${index}]: duplicate ${link.kind} link "${link.url}".`)
    }
    seenUrls.add(urlKey)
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

/** Keys from older backups that are not part of the current export. */
const LEGACY_DATA_KEYS = [
  'goals',
  'applications',
  'followUps',
  'companies',
  'contacts',
  'outreach',
  'interviews',
  'resumeVersions',
  'activityEvents',
  'preferences',
]

/**
 * Parses and validates backup text as untrusted input. Checks size, JSON syntax,
 * format identifier, format and schema versions, every record, duplicate IDs,
 * and duplicate links. Never changes a database.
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
    let changed = false
    // Older backups include tables that are not part of exports now. Drop them
    // and keep the counters and saved links.
    for (const key of LEGACY_DATA_KEYS) {
      if (key in data) {
        delete data[key]
        changed = true
      }
    }
    // Normalize valid URLs before strict validation and duplicate checks so old
    // backups cannot bypass the saved-link normalization and uniqueness rules.
    if (Array.isArray(data.savedLinks)) {
      let linksChanged = false
      const links = data.savedLinks.map((record) => {
        if (typeof record !== 'object' || record === null || Array.isArray(record)) return record
        const link = record as Record<string, unknown>
        if (typeof link.url !== 'string') return record
        const normalized = normalizeLinkUrl(link.url)
        if (!normalized || normalized === link.url) return record
        linksChanged = true
        return { ...link, url: normalized }
      })
      if (linksChanged) {
        data.savedLinks = links
        changed = true
      }
    }
    if (changed) sanitized = { ...header, data }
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
      'This backup contains duplicate IDs or links. Nothing was changed.',
      integrityIssues,
    )
  }

  return { ok: true, backup }
}
