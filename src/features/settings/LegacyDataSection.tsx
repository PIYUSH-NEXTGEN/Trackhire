import { useCallback, useEffect, useRef, useState } from 'react'
import { Download, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { downloadTextFile } from '@/lib/download'
import { storageErrorMessage } from '@/lib/storageErrors'
import {
  clearLegacyData,
  createLegacyDataExport,
  getLegacyDataCounts,
  LEGACY_TABLE_NAMES,
  legacyExportFilename,
  serializeLegacyDataExport,
  type LegacyDataCounts,
} from '@/services/legacy/legacyData'
import { cn } from '@/lib/cn'

const LEGACY_TABLE_LABELS: Record<(typeof LEGACY_TABLE_NAMES)[number], string> = {
  companies: 'Companies',
  applications: 'Applications',
  contacts: 'Contacts',
  outreach: 'Outreach',
  interviews: 'Interviews',
  followUps: 'Follow-ups',
  activityEvents: 'Activity events',
  resumeVersions: 'Resume versions',
  goals: 'Goals',
}

type Notice = { tone: 'success' | 'error'; text: string }

function NoticeBanner({ notice }: { notice: Notice | null }) {
  if (!notice) return null
  return (
    <p
      role={notice.tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'rounded-md border px-3 py-2 text-xs',
        notice.tone === 'error'
          ? 'border-danger/40 bg-danger/10 text-danger'
          : 'border-border bg-surface-muted text-text-muted',
      )}
    >
      {notice.text}
    </p>
  )
}

export function LegacyDataSection() {
  const [counts, setCounts] = useState<LegacyDataCounts | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [busy, setBusy] = useState<'export' | 'delete' | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const reloadSeqRef = useRef(0)

  const reload = useCallback(async () => {
    const request = reloadSeqRef.current + 1
    reloadSeqRef.current = request
    try {
      const nextCounts = await getLegacyDataCounts()
      if (request !== reloadSeqRef.current) return
      setCounts(nextCounts)
      setLoadError(null)
    } catch {
      if (request !== reloadSeqRef.current) return
      setLoadError('Could not read legacy records from browser storage. Try again.')
    } finally {
      if (request === reloadSeqRef.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
    return () => {
      reloadSeqRef.current += 1
    }
  }, [reload])

  const total = counts
    ? LEGACY_TABLE_NAMES.reduce((sum, name) => sum + counts[name], 0)
    : 0

  async function handleExport() {
    if (busy) return
    setBusy('export')
    setNotice(null)
    try {
      const exported = await createLegacyDataExport()
      const filename = legacyExportFilename(exported.exportedAt)
      downloadTextFile(filename, serializeLegacyDataExport(exported), 'application/json')
      setNotice({ tone: 'success', text: `Legacy data exported: ${filename}.` })
    } catch (error) {
      setNotice({
        tone: 'error',
        text: storageErrorMessage(error, 'Could not export legacy data. Nothing was changed.'),
      })
    } finally {
      setBusy(null)
    }
  }

  async function handleDelete() {
    if (busy) return
    setBusy('delete')
    setDeleteError(null)
    setNotice(null)
    try {
      await clearLegacyData()
      setDeleteDialogOpen(false)
      setNotice({ tone: 'success', text: 'Legacy data was deleted from this browser.' })
      await reload()
    } catch (error) {
      setDeleteError(
        storageErrorMessage(error, 'Could not delete legacy data. Nothing was changed.'),
      )
    } finally {
      setBusy(null)
    }
  }

  return (
    <section
      id="legacy-data"
      aria-labelledby="legacy-data-heading"
      className="flex scroll-mt-24 flex-col gap-4"
    >
      <div>
        <h2 id="legacy-data-heading" className="text-base font-semibold text-text">
          Legacy data
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-text-muted">
          Existing browsers may still hold records from an older TrackHire version. They are not
          shown in the app and are not part of normal backups. Export them first if you want a
          copy, then delete them. Deleting legacy data cannot be undone.
        </p>
      </div>

      {loading ? (
        <p role="status" className="text-sm text-text-muted">
          Loading legacy data…
        </p>
      ) : loadError ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-border bg-surface px-4 py-4">
          <p role="alert" className="text-sm text-danger">
            {loadError}
          </p>
          <Button
            onClick={() => {
              setLoading(true)
              void reload()
            }}
          >
            Try again
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface px-4 py-4">
          {counts && total > 0 ? (
            <ul className="flex flex-col gap-1 text-sm">
              {LEGACY_TABLE_NAMES.filter((name) => counts[name] > 0).map((name) => (
                <li key={name} className="flex items-center justify-between gap-4">
                  <span className="text-text-muted">{LEGACY_TABLE_LABELS[name]}</span>
                  <span className="font-medium tabular-nums text-text">{counts[name]}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-text-muted">No legacy records found in this browser.</p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => void handleExport()} disabled={total === 0 || busy !== null}>
              <Download size={15} aria-hidden="true" />
              {busy === 'export' ? 'Exporting…' : 'Export legacy data'}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setDeleteError(null)
                setDeleteDialogOpen(true)
              }}
              disabled={total === 0 || busy !== null}
            >
              <Trash2 size={15} aria-hidden="true" />
              Delete legacy data
            </Button>
          </div>
          <NoticeBanner notice={notice} />
        </div>
      )}

      <ConfirmDialog
        open={deleteDialogOpen}
        onClose={() => {
          setDeleteDialogOpen(false)
          setDeleteError(null)
        }}
        onConfirm={() => void handleDelete()}
        title="Delete legacy data?"
        confirmLabel="Delete legacy data"
        danger
        busy={busy === 'delete'}
        error={deleteError}
      >
        <p>
          {total} legacy {total === 1 ? 'record' : 'records'} will be permanently removed from
          this browser. This cannot be undone. Export the legacy data first if you need a copy.
        </p>
      </ConfirmDialog>
    </section>
  )
}
