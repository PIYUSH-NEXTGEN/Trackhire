import Dexie, { type EntityTable } from 'dexie'
import type {
  ActivityEvent,
  Application,
  Company,
  Contact,
  FollowUp,
  Interview,
  Outreach,
  Preference,
  ResumeVersion,
  SavedLink,
} from '@/types/domain'

export const DB_NAME = 'trackhire-db'
export const SCHEMA_VERSION = 3

/**
 * IndexedDB schema. Tables are typed as Record-shaped entities keyed by `id`;
 * `preferences` is keyed by `key`.
 *
 * Every schema change must add a new `this.version(n).stores(...)` block and
 * preserve existing records. See AGENT.md §8.2.
 */
export class TrackHireDatabase extends Dexie {
  companies!: EntityTable<Company, 'id'>
  applications!: EntityTable<Application, 'id'>
  contacts!: EntityTable<Contact, 'id'>
  outreach!: EntityTable<Outreach, 'id'> 
  interviews!: EntityTable<Interview, 'id'>
  followUps!: EntityTable<FollowUp, 'id'>
  activityEvents!: EntityTable<ActivityEvent, 'id'>
  resumeVersions!: EntityTable<ResumeVersion, 'id'>
  savedLinks!: EntityTable<SavedLink, 'id'>
  preferences!: EntityTable<Preference, 'key'>

  constructor(name: string = DB_NAME) {
    super(name)
    this.version(1).stores({
      companies: 'id, name, updatedAt',
      applications: 'id, companyId, status, applicationDate, source, updatedAt',
      contacts: 'id, companyId, name',
      outreach: 'id, companyId, contactId, applicationId, type, responseStatus, sentAt',
      interviews: 'id, applicationId, scheduledAt',
      followUps: 'id, status, dueAt, applicationId, outreachId',
      activityEvents: 'id, occurredAt, entityType, entityId, eventType',
      resumeVersions: 'id, name',
      goals: 'id, activityType, period',
      preferences: 'key',
    })
    this.version(2).stores({
      companies: 'id, name, updatedAt',
      applications: 'id, companyId, status, applicationDate, source, updatedAt',
      contacts: 'id, companyId, name',
      outreach: 'id, companyId, contactId, applicationId, type, responseStatus, sentAt',
      interviews: 'id, applicationId, scheduledAt',
      followUps: 'id, status, dueAt, applicationId, outreachId',
      activityEvents: 'id, occurredAt, entityType, entityId, eventType',
      resumeVersions: 'id, name',
      preferences: 'key',
    })
    this.version(3).stores({
      companies: 'id, name, updatedAt',
      applications: 'id, companyId, status, applicationDate, source, updatedAt',
      contacts: 'id, companyId, name',
      outreach: 'id, companyId, contactId, applicationId, type, responseStatus, sentAt',
      interviews: 'id, applicationId, scheduledAt',
      followUps: 'id, status, dueAt, applicationId, outreachId',
      activityEvents: 'id, occurredAt, entityType, entityId, eventType',
      resumeVersions: 'id, name',
      savedLinks: 'id, kind, createdAt',
      preferences: 'key',
    })
  }
}

/** Shared application database. Tests create isolated instances with a unique name. */
export const db = new TrackHireDatabase()
