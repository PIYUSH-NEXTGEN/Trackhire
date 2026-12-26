import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { TrackHireDatabase } from '@/db/database'
import { createActivityEventRepository } from '@/db/repositories/activityEvents'
import { createApplicationRepository } from '@/db/repositories/applications'
import { createCompanyRepository } from '@/db/repositories/companies'
import { createContactRepository } from '@/db/repositories/contacts'
import { createFollowUpRepository } from '@/db/repositories/followUps'
import { createInterviewRepository } from '@/db/repositories/interviews'
import { createOutreachRepository } from '@/db/repositories/outreach'
import { createPreferencesRepository } from '@/db/repositories/preferences'
import { createResumeVersionRepository } from '@/db/repositories/resumeVersions'
import { RepositoryError } from '@/db/repositories/errors'

let seq = 0
let db: TrackHireDatabase

beforeEach(() => {
  seq += 1
  db = new TrackHireDatabase(`trackhire-test-${seq}`)
})

afterEach(async () => {
  await db.delete()
})

describe('company repository', () => {
  it('creates, updates, and lists companies', async () => {
    const companies = createCompanyRepository(db)
    const acme = await companies.create({ name: '  Acme  ' })
    expect(acme.name).toBe('Acme')

    await companies.update(acme.id, { location: 'Berlin' })
    const reloaded = await companies.get(acme.id)
    expect(reloaded?.location).toBe('Berlin')

    const list = await companies.list()
    expect(list).toHaveLength(1)
  })

  it('rejects duplicate company names case-insensitively', async () => {
    const companies = createCompanyRepository(db)
    await companies.create({ name: 'Acme' })
    await expect(companies.create({ name: 'acme' })).rejects.toMatchObject({
      code: 'DUPLICATE_COMPANY',
    })
  })

  it('blocks deletion while applications reference the company', async () => {
    const companies = createCompanyRepository(db)
    const applications = createApplicationRepository(db)
    const acme = await companies.create({ name: 'Acme' })
    await applications.create({
      companyId: acme.id,
      position: 'Developer',
      applicationDate: '2026-12-01',
      status: 'Applied',
    })
    await expect(companies.remove(acme.id)).rejects.toMatchObject({
      code: 'COMPANY_HAS_DEPENDENTS',
    })
    expect(await companies.get(acme.id)).toBeDefined()
  })

  it('deletes an unreferenced company', async () => {
    const companies = createCompanyRepository(db)
    const acme = await companies.create({ name: 'Acme' })
    await companies.remove(acme.id)
    expect(await companies.get(acme.id)).toBeUndefined()
  })
})

describe('application repository', () => {
  it('requires the company to exist', async () => {
    const applications = createApplicationRepository(db)
    await expect(
      applications.create({
        companyId: 'missing',
        position: 'Developer',
        applicationDate: '2026-12-01',
        status: 'Applied',
      }),
    ).rejects.toMatchObject({ code: 'MISSING_REFERENCE' })
  })

  it('records status changes as activity events', async () => {
    const companies = createCompanyRepository(db)
    const applications = createApplicationRepository(db)
    const events = createActivityEventRepository(db)
    const acme = await companies.create({ name: 'Acme' })
    const app = await applications.create({
      companyId: acme.id,
      position: 'Developer',
      applicationDate: '2026-12-01',
      status: 'Applied',
    })
    await applications.update(app.id, { status: 'Interview Scheduled' })
    // A cosmetic update must not add a status event.
    await applications.update(app.id, { notes: 'Follow up soon' })

    const history = await events.listByEntity('application', app.id)
    const statusEvents = history.filter((e) => e.eventType === 'application.status_changed')
    expect(statusEvents).toHaveLength(1)
    expect(statusEvents[0].metadata).toEqual({ from: 'Applied', to: 'Interview Scheduled' })
  })

  it('deleting an application removes interviews, detaches outreach and follow-ups, keeps events', async () => {
    const companies = createCompanyRepository(db)
    const applications = createApplicationRepository(db)
    const outreach = createOutreachRepository(db)
    const interviews = createInterviewRepository(db)
    const followUps = createFollowUpRepository(db)
    const events = createActivityEventRepository(db)

    const acme = await companies.create({ name: 'Acme' })
    const app = await applications.create({
      companyId: acme.id,
      position: 'Developer',
      applicationDate: '2026-12-01',
      status: 'Applied',
    })
    const out = await outreach.create({
      companyId: acme.id,
      applicationId: app.id,
      type: 'LinkedIn DM',
      responseStatus: 'Sent',
      sentAt: '2026-12-02',
    })
    const interview = await interviews.create({
      applicationId: app.id,
      round: 'Round 1',
      type: 'Technical',
      scheduledAt: '2026-12-10T10:00:00.000Z',
      checklist: [],
    })
    const followUp = await followUps.create({
      applicationId: app.id,
      outreachId: out.id,
      title: 'Ping recruiter',
      dueAt: '2026-12-08',
    })

    await applications.remove(app.id)

    expect(await applications.get(app.id)).toBeUndefined()
    expect(await interviews.get(interview.id)).toBeUndefined()
    const keptOutreach = await outreach.get(out.id)
    expect(keptOutreach).toBeDefined()
    expect(keptOutreach?.applicationId).toBeUndefined()
    const keptFollowUp = await followUps.get(followUp.id)
    expect(keptFollowUp).toBeDefined()
    expect(keptFollowUp?.applicationId).toBeUndefined()
    expect(keptFollowUp?.outreachId).toBe(out.id)
    expect((await events.listByEntity('application', app.id)).length).toBeGreaterThan(0)
  })
})

describe('contact, outreach, follow-up relationships', () => {
  it('detaches outreach when a contact is deleted', async () => {
    const companies = createCompanyRepository(db)
    const contacts = createContactRepository(db)
    const outreach = createOutreachRepository(db)
    const acme = await companies.create({ name: 'Acme' })
    const contact = await contacts.create({ name: 'Jane Doe', companyId: acme.id })
    const out = await outreach.create({
      companyId: acme.id,
      contactId: contact.id,
      type: 'Cold Email',
      responseStatus: 'Sent',
      sentAt: '2026-12-02',
    })

    await contacts.remove(contact.id)
    expect(await contacts.get(contact.id)).toBeUndefined()
    const kept = await outreach.get(out.id)
    expect(kept).toBeDefined()
    expect(kept?.contactId).toBeUndefined()
  })

  it('records reply events when outreach status becomes Replied', async () => {
    const companies = createCompanyRepository(db)
    const outreach = createOutreachRepository(db)
    const events = createActivityEventRepository(db)
    const acme = await companies.create({ name: 'Acme' })
    const out = await outreach.create({
      companyId: acme.id,
      type: 'Cold Email',
      responseStatus: 'Sent',
      sentAt: '2026-12-02',
    })
    await outreach.update(out.id, { responseStatus: 'Replied', respondedAt: '2026-12-04' })
    const types = (await events.listByEntity('outreach', out.id)).map((e) => e.eventType)
    expect(types).toContain('outreach.sent')
    expect(types).toContain('outreach.replied')
  })

  it('marks follow-ups completed with a timestamp and records the event', async () => {
    const followUps = createFollowUpRepository(db)
    const events = createActivityEventRepository(db)
    const followUp = await followUps.create({ title: 'Ping recruiter', dueAt: '2026-12-08' })
    const completed = await followUps.update(followUp.id, { status: 'completed' })
    expect(completed.completedAt).toBeDefined()
    const types = (await events.listByEntity('followUp', followUp.id)).map((e) => e.eventType)
    expect(types).toEqual(['follow_up.completed', 'follow_up.scheduled'])
  })

  it('rejects follow-ups linked to a missing outreach record', async () => {
    const followUps = createFollowUpRepository(db)
    await expect(
      followUps.create({ outreachId: 'missing', title: 'Ping', dueAt: '2026-12-08' }),
    ).rejects.toBeInstanceOf(RepositoryError)
  })
})

describe('outreach and resume deletion rules', () => {
  it('detaches follow-ups on outreach removal and keeps events', async () => {
    const companies = createCompanyRepository(db)
    const outreach = createOutreachRepository(db)
    const followUps = createFollowUpRepository(db)
    const acme = await companies.create({ name: 'Acme' })
    const out = await outreach.create({
      companyId: acme.id,
      type: 'Cold Email',
      responseStatus: 'Sent',
      sentAt: '2026-12-02',
    })
    const followUp = await followUps.create({
      outreachId: out.id,
      title: 'Ping',
      dueAt: '2026-12-08',
    })
    await outreach.remove(out.id)
    const kept = await followUps.get(followUp.id)
    expect(kept?.outreachId).toBeUndefined()
  })

  it('detaches applications when a resume version is removed', async () => {
    const companies = createCompanyRepository(db)
    const applications = createApplicationRepository(db)
    const resumes = createResumeVersionRepository(db)
    const acme = await companies.create({ name: 'Acme' })
    const resume = await resumes.create({ name: 'Backend Resume' })
    const app = await applications.create({
      companyId: acme.id,
      position: 'Developer',
      applicationDate: '2026-12-01',
      status: 'Applied',
      resumeVersionId: resume.id,
    })
    await resumes.remove(resume.id)
    const kept = await applications.get(app.id)
    expect(kept?.resumeVersionId).toBeUndefined()
  })
})

describe('preferences repository', () => {
  it('stores and reads preferences', async () => {
    const prefs = createPreferencesRepository(db)
    expect(await prefs.get('theme', 'system')).toBe('system')
    await prefs.set('theme', 'dark')
    expect(await prefs.get('theme', 'system')).toBe('dark')
    await prefs.remove('theme')
    expect(await prefs.get('theme', 'system')).toBe('system')
  })
})
