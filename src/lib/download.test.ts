import { afterEach, describe, expect, it, vi } from 'vitest'
import { downloadTextFile } from '@/lib/download'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('downloadTextFile', () => {
  it('clicks a temporary download link for the blob and revokes it later', () => {
    vi.useFakeTimers()
    const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:trackhire-download')
    const revokeUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    const clicked: Array<{ href: string; download: string; rel: string }> = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push({ href: this.href, download: this.download, rel: this.rel })
    })

    downloadTextFile('trackhire-backup.json', '{"ok":true}', 'application/json')

    expect(createUrl).toHaveBeenCalledTimes(1)
    const blob = createUrl.mock.calls[0]?.[0]
    expect(blob).toBeInstanceOf(Blob)
    expect((blob as Blob).type).toBe('application/json')
    expect(clicked).toEqual([
      { href: 'blob:trackhire-download', download: 'trackhire-backup.json', rel: 'noopener' },
    ])
    expect(document.querySelector('a[download]')).toBeNull()
    expect(revokeUrl).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1000)
    expect(revokeUrl).toHaveBeenCalledWith('blob:trackhire-download')
  })

  it('cleans up the temporary link and object URL when the download click throws', () => {
    vi.useFakeTimers()
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:trackhire-failed')
    const revokeUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
      throw new Error('download blocked')
    })

    expect(() => downloadTextFile('trackhire-backup.json', '{}', 'application/json')).toThrow(
      'download blocked',
    )

    expect(document.querySelector('a[download]')).toBeNull()
    vi.advanceTimersByTime(1000)
    expect(revokeUrl).toHaveBeenCalledWith('blob:trackhire-failed')
  })
})
