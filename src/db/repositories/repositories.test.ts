import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { TrackHireDatabase } from '@/db/database'
import { createActivityEventRepository } from '@/db/repositories/activityEvents'
import { createApplicationRepository } from '@/db/repositories/applications'
import { createCompanyRepository } from '@/db/repositories/companies'
import { createContactRepository } from '@/db/repositories/contacts'
import { createInterviewRepository } from '@/db/repositories/interviews'
import { createOutreachRepository } from '@/db/repositories/outreach'
import { createPreferencesRepository } from '@/db/repositories/preferences'
import { createResumeVersionRepository } from '@/db/repositories/resumeVersions'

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

  it('deleting an application removes interviews, detaches outreach, keeps events', async () => {
    const companies = createCompanyRepository(db)
    const applications = createApplicationRepository(db)
    const outreach = createOutreachRepository(db)
    const interviews = createInterviewRepository(db)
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
    await applications.remove(app.id)

    expect(await applications.get(app.id)).toBeUndefined()
    expect(await interviews.get(interview.id)).toBeUndefined()
    const keptOutreach = await outreach.get(out.id)
    expect(keptOutreach).toBeDefined()
    expect(keptOutreach?.applicationId).toBeUndefined()
    expect((await events.listByEntity('application', app.id)).length).toBeGreaterThan(0)
  })
})

describe('contact and outreach relationships', () => {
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

})

describe('outreach and resume deletion rules', () => {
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
