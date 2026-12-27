import { describe, expect, it } from 'vitest'
import {
  CSV_HEADERS,
  buildApplicationsCsv,
  buildContactsCsv,
  buildCountersCsv,
  buildCsvExport,
  buildInterviewsCsv,
  buildOutreachCsv,
  csvCell,
  neutralizeCsvValue,
  toCsv,
} from '@/services/backup/csv'
import type {
  Application,
  Company,
  Contact,
  Interview,
  Outreach,
  ResumeVersion,
} from '@/types/domain'

const STAMP = '2026-12-20T10:00:00.000Z'
const TODAY = '2026-12-26'

const acme: Company = { id: 'co1', name: 'Acme, Inc.', createdAt: STAMP, updatedAt: STAMP }
const resume: ResumeVersion = { id: 'r1', name: 'Backend resume', createdAt: STAMP, updatedAt: STAMP }
const application: Application = {
  id: 'a1',
  companyId: 'co1',
  position: 'Backend Developer',
  location: 'Berlin',
  employmentType: 'Full-time',
  salary: 60000,
  currency: 'USD',
  applicationDate: '2026-12-20',
  source: 'LinkedIn',
  status: 'Applied',
  resumeVersionId: 'r1',
  notes: '=SUM(A1)\nline two',
  createdAt: STAMP,
  updatedAt: STAMP,
}
const contact: Contact = {
  id: 'ct1',
  companyId: 'co1',
  name: 'Jane "JD" Doe',
  designation: 'Recruiter',
  email: 'jane@example.com',
  createdAt: STAMP,
  updatedAt: STAMP,
}
const outreachRecord: Outreach = {
  id: 'o1',
  companyId: 'co1',
  contactId: 'ct1',
  applicationId: 'a1',
  type: 'Cold Email',
  sentAt: '2026-12-21',
  subject: 'Quick question',
  messageNotes: '-please ignore-',
  responseStatus: 'Replied',
  respondedAt: '2026-12-22',
  createdAt: STAMP,
  updatedAt: STAMP,
}
const interview: Interview = {
  id: 'i1',
  applicationId: 'a1',
  round: 'Round 1',
  type: 'Technical',
  scheduledAt: '2026-12-28T10:00:00.000Z',
  interviewer: 'Jane Doe',
  checklist: [
    { id: 't1', label: 'Research company', done: true },
    { id: 't2', label: 'Practice', done: false },
  ],
  createdAt: STAMP,
  updatedAt: STAMP,
}

describe('CSV escaping', () => {
  it('neutralizes spreadsheet formulas', () => {
    expect(neutralizeCsvValue('=SUM(A1)')).toBe("'=SUM(A1)")
    expect(neutralizeCsvValue('+1+1')).toBe("'+1+1")
    expect(neutralizeCsvValue('-1')).toBe("'-1")
    expect(neutralizeCsvValue('@cmd')).toBe("'@cmd")
    expect(neutralizeCsvValue('\ttext')).toBe("'\ttext")
    expect(neutralizeCsvValue('\rtext')).toBe("'\rtext")
    expect(neutralizeCsvValue('plain')).toBe('plain')
    expect(neutralizeCsvValue(null)).toBe('')
    expect(neutralizeCsvValue(undefined)).toBe('')
    expect(neutralizeCsvValue(5)).toBe('5')
  })

  it('quotes every cell and doubles inner quotes', () => {
    expect(csvCell('a,b')).toBe('"a,b"')
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell('line1\nline2')).toBe('"line1\nline2"')
    expect(csvCell('=1+1')).toBe(`"'=1+1"`)
  })

  it('writes a BOM, CRLF rows, and a trailing newline', () => {
    const csv = toCsv(['A', 'B'], [['x,y', 'say "hi"'], ['=1+1', null]])
    expect(csv).toBe('\uFEFF"A","B"\r\n"x,y","say ""hi"""\r\n"\'=1+1",""\r\n')
  })
})

describe('CSV exports', () => {
  const source = {
    companies: [acme],
    applications: [application],
    contacts: [contact],
    outreach: [outreachRecord],
    interviews: [interview],
    resumeVersions: [resume],
    searchCounts: { applied: 7, outreach: 11, replied: 4, interviews: 2, rejected: 3, offers: 1 },
  }

  it('exports applications with linked names and safe notes', () => {
    const csv = buildApplicationsCsv(source, TODAY)
    expect(csv.kind).toBe('applications')
    expect(csv.filename).toBe('trackhire-applications-2026-12-26.csv')
    expect(csv.rowCount).toBe(1)
    expect(csv.content.startsWith('\uFEFF')).toBe(true)
    expect(csv.content).toContain(`"${CSV_HEADERS.applications.join('","')}"\r\n`)
    expect(csv.content).toContain('"Acme, Inc."')
    expect(csv.content).toContain('"Backend resume"')
    expect(csv.content).toContain('"60000"')
    expect(csv.content).toContain(`"'=SUM(A1)\nline two"`)
  })

  it('exports outreach with contact and application details', () => {
    const csv = buildOutreachCsv(source, TODAY)
    expect(csv.filename).toBe('trackhire-outreach-2026-12-26.csv')
    expect(csv.rowCount).toBe(1)
    expect(csv.content).toContain('"Jane ""JD"" Doe"')
    expect(csv.content).toContain('"jane@example.com"')
    expect(csv.content).toContain('"Backend Developer (Acme, Inc.)"')
    expect(csv.content).toContain(`"'-please ignore-"`)
  })

  it('exports contacts', () => {
    const csv = buildContactsCsv(source, TODAY)
    expect(csv.filename).toBe('trackhire-contacts-2026-12-26.csv')
    expect(csv.rowCount).toBe(1)
    expect(csv.content).toContain('"Jane ""JD"" Doe"')
    expect(csv.content).toContain('"Acme, Inc."')
  })

  it('exports interviews with checklist status', () => {
    const csv = buildInterviewsCsv(source, TODAY)
    expect(csv.filename).toBe('trackhire-interviews-2026-12-26.csv')
    expect(csv.rowCount).toBe(1)
    expect(csv.content).toContain('"Research company: done; Practice: pending"')
    expect(csv.content).toContain('"Technical"')
  })

  it('exports empty tables as a header-only file', () => {
    const empty = {
      companies: [],
      applications: [],
      contacts: [],
      outreach: [],
      interviews: [],
      resumeVersions: [],
    }
    const csv = buildOutreachCsv(empty, TODAY)
    expect(csv.rowCount).toBe(0)
    expect(csv.content.split('\r\n').filter(Boolean)).toHaveLength(1)
  })

  it('exports home counters as one summary row', () => {
    const csv = buildCountersCsv(source, TODAY)
    expect(csv.kind).toBe('counters')
    expect(csv.filename).toBe('trackhire-counters-2026-12-26.csv')
    expect(csv.rowCount).toBe(1)
    expect(csv.content).toContain(
      `"${CSV_HEADERS.counters.join('","')}"\r\n`,
    )
    expect(csv.content).toContain('"7","11","4","2","3","1"')
  })

  it('builds each kind through buildCsvExport', () => {
    expect(buildCsvExport('applications', source, TODAY)).toEqual(buildApplicationsCsv(source, TODAY))
    expect(buildCsvExport('outreach', source, TODAY)).toEqual(buildOutreachCsv(source, TODAY))
    expect(buildCsvExport('contacts', source, TODAY)).toEqual(buildContactsCsv(source, TODAY))
    expect(buildCsvExport('interviews', source, TODAY)).toEqual(buildInterviewsCsv(source, TODAY))
    expect(buildCsvExport('counters', source, TODAY)).toEqual(buildCountersCsv(source, TODAY))
  })
})
