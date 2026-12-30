import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { TrackitDatabase } from '@/db/database'
import { createSavedLinkRepository } from '@/db/repositories/savedLinks'

let seq = 0
let db: TrackitDatabase

beforeEach(() => {
  seq += 1
  db = new TrackitDatabase(`trackit-saved-links-test-${seq}`)
})

afterEach(async () => {
  await db.delete()
})

describe('saved link repository', () => {
  it('saves job portal links and cold DM links with follow-up days', async () => {
    const links = createSavedLinkRepository(db)
    const job = await links.create({ kind: 'jobPortal', url: 'linkedin.com/jobs/1' })
    expect(job.url).toBe('https://linkedin.com/jobs/1')
    expect(job.followUpDays).toBeUndefined()

    const dm = await links.create({
      kind: 'coldDm',
      url: 'https://chat.example/dm/2',
      followUpDays: 4,
    })
    expect(dm.followUpDays).toBe(4)

    expect(await links.list()).toHaveLength(2)
    expect((await links.list('jobPortal')).map((link) => link.id)).toEqual([job.id])
    expect((await links.list('coldDm')).map((link) => link.id)).toEqual([dm.id])
  })

  it('rejects invalid links and follow-up day counts', async () => {
    const links = createSavedLinkRepository(db)
    await expect(
      links.create({ kind: 'jobPortal', url: 'javascript:alert(1)' }),
    ).rejects.toMatchObject({ code: 'INVALID_URL' })
    await expect(
      links.create({ kind: 'jobPortal', url: 'https://jobs.example/1', followUpDays: 2 }),
    ).rejects.toMatchObject({ code: 'INVALID_URL' })
    await expect(
      links.create({ kind: 'unknown' as never, url: 'https://jobs.example/2' }),
    ).rejects.toMatchObject({ code: 'INVALID_URL' })
    await expect(
      links.create({ kind: 'coldDm', url: 'https://chat.example/1', followUpDays: 0 }),
    ).rejects.toMatchObject({ code: 'INVALID_URL' })
    await expect(
      links.create({ kind: 'coldDm', url: 'https://chat.example/1', followUpDays: 400 }),
    ).rejects.toMatchObject({ code: 'INVALID_URL' })
  })

  it('rejects a duplicate link in the same section only', async () => {
    const links = createSavedLinkRepository(db)
    await links.create({ kind: 'jobPortal', url: 'https://jobs.example/1' })
    await expect(
      links.create({ kind: 'jobPortal', url: 'https://jobs.example/1' }),
    ).rejects.toMatchObject({ code: 'DUPLICATE_LINK' })
    await expect(
      links.create({ kind: 'coldDm', url: 'https://jobs.example/1' }),
    ).resolves.toMatchObject({ kind: 'coldDm' })
  })

  it('detects a duplicate when an existing stored URL is not normalized', async () => {
    const links = createSavedLinkRepository(db)
    await db.savedLinks.add({
      id: 'legacy-uppercase-link',
      kind: 'jobPortal',
      url: 'HTTPS://JOBS.EXAMPLE/view/42',
      createdAt: '2026-12-20T10:00:00.000Z',
      updatedAt: '2026-12-20T10:00:00.000Z',
    })

    await expect(
      links.create({ kind: 'jobPortal', url: 'https://jobs.example/view/42' }),
    ).rejects.toMatchObject({ code: 'DUPLICATE_LINK' })
  })

  it('marks a cold DM follow-up as done and can undo it', async () => {
    const links = createSavedLinkRepository(db)
    const dm = await links.create({
      kind: 'coldDm',
      url: 'https://chat.example/dm/3',
      followUpDays: 2,
    })
    const done = await links.setFollowUpDone(dm.id, true)
    expect(done.followUpDone).toBe(true)
    expect((await links.list('coldDm'))[0]?.followUpDone).toBe(true)

    const undone = await links.setFollowUpDone(dm.id, false)
    expect(undone.followUpDone).toBeUndefined()

    const job = await links.create({ kind: 'jobPortal', url: 'https://jobs.example/2' })
    await expect(links.setFollowUpDone(job.id, true)).rejects.toMatchObject({
      code: 'INVALID_URL',
    })
    await expect(links.setFollowUpDone('missing', true)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })

  it('adds follow-up days to a cold DM link and validates the count', async () => {
    const links = createSavedLinkRepository(db)
    const dm = await links.create({ kind: 'coldDm', url: 'https://chat.example/dm/4' })
    expect(dm.followUpDays).toBeUndefined()

    const updated = await links.setFollowUpDays(dm.id, 5)
    expect(updated.followUpDays).toBe(5)
    expect((await links.list('coldDm'))[0]?.followUpDays).toBe(5)

    await expect(links.setFollowUpDays(dm.id, 0)).rejects.toMatchObject({
      code: 'INVALID_URL',
    })
    await expect(links.setFollowUpDays(dm.id, 400)).rejects.toMatchObject({
      code: 'INVALID_URL',
    })

    const job = await links.create({ kind: 'jobPortal', url: 'https://jobs.example/3' })
    await expect(links.setFollowUpDays(job.id, 2)).rejects.toMatchObject({
      code: 'INVALID_URL',
    })
    await expect(links.setFollowUpDays('missing', 2)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })

  it('updates a link URL and cold DM follow-up days', async () => {
    const links = createSavedLinkRepository(db)
    const job = await links.create({ kind: 'jobPortal', url: 'https://jobs.example/1' })
    const other = await links.create({ kind: 'jobPortal', url: 'https://jobs.example/2' })
    const updatedJob = await links.update(job.id, { url: 'linkedin.com/jobs/3' })
    expect(updatedJob.url).toBe('https://linkedin.com/jobs/3')
    expect(updatedJob.kind).toBe('jobPortal')

    await expect(links.update(job.id, { url: 'https://jobs.example/2' })).rejects.toMatchObject({
      code: 'DUPLICATE_LINK',
    })
    await expect(links.update(other.id, { url: 'not a link' })).rejects.toMatchObject({
      code: 'INVALID_URL',
    })
    await expect(links.update('missing', { url: 'https://jobs.example/4' })).rejects.toMatchObject(
      { code: 'NOT_FOUND' },
    )

    const dm = await links.create({
      kind: 'coldDm',
      url: 'https://chat.example/dm/1',
      followUpDays: 2,
    })
    await links.setFollowUpDone(dm.id, true)
    const sameDays = await links.update(dm.id, {
      url: 'https://chat.example/dm/1',
      followUpDays: 2,
    })
    expect(sameDays.followUpDone).toBe(true)

    const changedDays = await links.update(dm.id, {
      url: 'https://chat.example/dm/2',
      followUpDays: 5,
    })
    expect(changedDays.followUpDays).toBe(5)
    expect(changedDays.followUpDone).toBeUndefined()

    const cleared = await links.update(dm.id, { url: 'https://chat.example/dm/2' })
    expect(cleared.followUpDays).toBeUndefined()
    expect(cleared.followUpDone).toBeUndefined()
    await expect(
      links.update(dm.id, { url: 'https://chat.example/dm/2', followUpDays: 0 }),
    ).rejects.toMatchObject({ code: 'INVALID_URL' })
  })

  it('removes a saved link and reports a missing link', async () => {
    const links = createSavedLinkRepository(db)
    const link = await links.create({ kind: 'jobPortal', url: 'https://jobs.example/1' })
    await links.remove(link.id)
    expect(await links.list()).toEqual([])
    await expect(links.remove(link.id)).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })
})
