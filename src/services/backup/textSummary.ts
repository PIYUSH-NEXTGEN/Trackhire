import { describeLink, followUpDateFrom } from '@/lib/links'
import { formatDateOnly } from '@/lib/format'
import { toLocalDate } from '@/lib/dates'
import type { SearchCounts } from '@/features/landing/searchCounts'
import type { SavedLink } from '@/types/domain'

export interface TextSummaryInput {
  savedLinks: SavedLink[]
  searchCounts: SearchCounts
  exportedAt: string
}

function savedDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return formatDateOnly(toLocalDate(date))
}

function linkLines(links: SavedLink[], kind: SavedLink['kind']): string[] {
  const ofKind = links.filter((link) => link.kind === kind)
  if (ofKind.length === 0) return ['None saved.']
  const lines: string[] = []
  ofKind.forEach((link, index) => {
    const { host } = describeLink(link.url)
    lines.push(`${index + 1}. ${host}`)
    lines.push(`   Link: ${link.url}`)
    lines.push(`   Saved on: ${savedDate(link.createdAt)}`)
    if (kind === 'coldDm' && link.followUpDone) {
      lines.push('   Follow-up: done')
    } else if (kind === 'coldDm' && link.followUpDays) {
      const due = followUpDateFrom(link.createdAt, link.followUpDays)
      lines.push(
        `   Follow up after: ${link.followUpDays} ${link.followUpDays === 1 ? 'day' : 'days'}` +
          (due ? ` (on ${formatDateOnly(due)})` : ''),
      )
    }
  })
  return lines
}

/** Builds a plain-language text summary of counters and saved links. */
export function buildTextSummary({ savedLinks, searchCounts, exportedAt }: TextSummaryInput): string {
  const hasColdDm = savedLinks.some((link) => link.kind === 'coldDm')
  const lines: string[] = [
    'TrackHire export',
    '',
    `Exported: ${savedDate(exportedAt)}`,
    '',
    'Home counters',
    `Jobs applied: ${searchCounts.applied}`,
    `Cold DMs & emails: ${searchCounts.outreach}`,
    `People replied: ${searchCounts.replied}`,
    `Interviews: ${searchCounts.interviews}`,
    `Rejected: ${searchCounts.rejected}`,
    `Offers: ${searchCounts.offers}`,
    '',
    'Job portal links',
    ...linkLines(savedLinks, 'jobPortal'),
  ]

  if (hasColdDm) {
    lines.push('', 'Cold DM links', ...linkLines(savedLinks, 'coldDm'))
  }

  return `${lines.join('\n')}\n`
}

export function textSummaryFilename(today: string): string {
  return `trackhire-summary-${today}.txt`
}
