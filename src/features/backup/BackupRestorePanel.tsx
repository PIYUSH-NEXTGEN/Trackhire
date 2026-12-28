import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Download, FileText, ShieldCheck, Upload } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field } from '@/components/ui/Field'
import { Input } from '@/components/ui/Input'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { cn } from '@/lib/cn'
import { todayLocalDate } from '@/lib/dates'
import { formatDateTime } from '@/lib/format'
import { downloadTextFile } from '@/lib/download'
import { storageErrorMessage } from '@/lib/storageErrors'
import { db } from '@/db/database'
import { preferencesRepository } from '@/db/repositories/preferences'
import { useBackupReminderStore } from '@/stores/backupStore'
import {
  collectBackupData,
  backupFilename,
  createBackup,
  serializeBackup,
} from '@/services/backup/backupExport'
import {
  BackupImportError,
  applyImport,
  previewImport,
  type BackupPreview,
  type ImportMode,
} from '@/services/backup/backupImport'
import { BACKUP_REMINDER_DAYS } from '@/services/backup/backupReminder'
import {
  MAX_BACKUP_FILE_BYTES,
  isIsoInstant,
  parseBackupText,
  type BackupData,
  type BackupDataKey,
  type BackupFile,
} from '@/services/backup/backupSchema'
import { buildTextSummary, textSummaryFilename } from '@/services/backup/textSummary'

type Notice = { tone: 'success' | 'warning' | 'error'; text: string }

const TABLE_LABELS: { key: BackupDataKey; label: string }[] = [
  { key: 'savedLinks', label: 'Saved links' },
]

const MAX_MB = MAX_BACKUP_FILE_BYTES / (1024 * 1024)

function NoticeBanner({ notice, className }: { notice: Notice | null; className?: string }) {
  if (!notice) return null
  const toneClasses =
    notice.tone === 'error'
      ? 'border-danger/40 bg-danger-soft text-danger'
      : notice.tone === 'warning'
        ? 'border-warning/40 bg-warning-soft text-warning'
        : 'border-success/40 bg-success-soft text-success'
  return (
    <p
      role={notice.tone === 'error' ? 'alert' : 'status'}
      className={cn('rounded-md border px-3 py-2 text-xs', toneClasses, className)}
    >
      {notice.text}
    </p>
  )
}

function BackupIntro() {
  return (
    <div className="max-w-2xl">
      <h2 id="backup-heading" className="text-base font-semibold text-text">
        Backup &amp; Restore
      </h2>
      <p className="mt-1 text-sm text-text-muted">
        Export home-page counters and saved links as JSON or a plain text summary. Exports always
        include job portal links. Cold DM links are included only when you tick the box.
      </p>
    </div>
  )
}

export function BackupRestorePanel() {
  const [data, setData] = useState<BackupData | null>(null)
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const [exportNotice, setExportNotice] = useState<Notice | null>(null)
  const [textNotice, setTextNotice] = useState<Notice | null>(null)
  const [includeColdDm, setIncludeColdDm] = useState(false)
  const [importNotice, setImportNotice] = useState<Notice | null>(null)

  const [pendingFileName, setPendingFileName] = useState<string | null>(null)
  const [pendingBackup, setPendingBackup] = useState<BackupFile | null>(null)
  const [preview, setPreview] = useState<BackupPreview | null>(null)
  const [importMode, setImportMode] = useState<ImportMode>('merge')
  const [importError, setImportError] = useState<string | null>(null)
  const [importIssues, setImportIssues] = useState<string[]>([])
  const [applying, setApplying] = useState(false)
  const [replaceDialogOpen, setReplaceDialogOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const fileSelectionRef = useRef(0)
  const reloadSeqRef = useRef(0)

  const markExported = useBackupReminderStore((state) => state.markExported)
  const refreshReminder = useBackupReminderStore((state) => state.refresh)

  const reload = useCallback(async () => {
    const request = reloadSeqRef.current + 1
    reloadSeqRef.current = request
    try {
      const [snapshot, lastBackupRaw] = await Promise.all([
        collectBackupData(),
        preferencesRepository.get<unknown>('lastBackupAt', null),
      ])
      if (request !== reloadSeqRef.current) return
      setData(snapshot)
      setLastBackupAt(
        typeof lastBackupRaw === 'string' && isIsoInstant(lastBackupRaw) ? lastBackupRaw : null,
      )
      setLoadError(null)
    } catch {
      if (request !== reloadSeqRef.current) return
      setLoadError('Could not read your saved data from browser storage. Try again.')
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

  async function handleExportBackup() {
    if (busy) return
    setBusy('backup')
    setExportNotice(null)
    try {
      const backup = await createBackup(undefined, undefined, undefined, { includeColdDm })
      const filename = backupFilename(backup.exportedAt)
      downloadTextFile(filename, serializeBackup(backup), 'application/json')
      setExportNotice({ tone: 'success', text: `Backup exported: ${filename}.` })
      try {
        await preferencesRepository.set('lastBackupAt', backup.exportedAt)
        markExported(backup.exportedAt)
        await reload()
      } catch {
        setExportNotice({
          tone: 'warning',
          text: `Backup exported: ${filename}. TrackHire could not save the reminder date in browser storage.`,
        })
      }
    } catch (error) {
      setExportNotice({
        tone: 'error',
        text: storageErrorMessage(error, 'Could not export the backup. Your data is unchanged.'),
      })
    } finally {
      setBusy(null)
    }
  }

  async function handleTextExport() {
    if (busy) return
    setBusy('text')
    setTextNotice(null)
    try {
      const snapshot = await collectBackupData(undefined, undefined, { includeColdDm })
      const today = todayLocalDate()
      const exportedAt = new Date().toISOString()
      const content = buildTextSummary({ ...snapshot, exportedAt })
      const filename = textSummaryFilename(today)
      downloadTextFile(filename, content, 'text/plain;charset=utf-8')
      setTextNotice({ tone: 'success', text: `Backup exported: ${filename}.` })
      try {
        await preferencesRepository.set('lastBackupAt', exportedAt)
        markExported(exportedAt)
        await reload()
      } catch {
        setTextNotice({
          tone: 'warning',
          text: `Backup exported: ${filename}. TrackHire could not save the reminder date in browser storage.`,
        })
      }
    } catch (error) {
      setTextNotice({
        tone: 'error',
        text: storageErrorMessage(error, 'Could not export the text file. Try again.'),
      })
    } finally {
      setBusy(null)
    }
  }

  function clearPendingImport() {
    fileSelectionRef.current += 1
    setPendingFileName(null)
    setPendingBackup(null)
    setPreview(null)
    setImportError(null)
    setImportIssues([])
    setReplaceDialogOpen(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    const selection = fileSelectionRef.current + 1
    fileSelectionRef.current = selection
    setImportNotice(null)
    setPendingFileName(null)
    setPendingBackup(null)
    setPreview(null)
    setImportError(null)
    setImportIssues([])
    setReplaceDialogOpen(false)
    if (!file) return

    if (file.size > MAX_BACKUP_FILE_BYTES) {
      setImportError(
        `This file is ${(file.size / (1024 * 1024)).toFixed(1)} MB. Backup files must be ${MAX_MB} MB or less.`,
      )
      input.value = ''
      return
    }

    let text: string
    try {
      text = await file.text()
    } catch {
      if (selection !== fileSelectionRef.current) return
      setImportError('Could not read the file. Try again.')
      input.value = ''
      return
    }
    if (selection !== fileSelectionRef.current) return
    input.value = ''

    const parsed = parseBackupText(text, { maxBytes: MAX_BACKUP_FILE_BYTES })
    if (!parsed.ok) {
      setImportError(parsed.message)
      setImportIssues(parsed.issues ?? [])
      return
    }

    try {
      const nextPreview = await previewImport(db, parsed.backup)
      if (selection !== fileSelectionRef.current) return
      setPendingFileName(file.name)
      setPendingBackup(parsed.backup)
      setPreview(nextPreview)
      setImportMode('merge')
    } catch (error) {
      if (selection !== fileSelectionRef.current) return
      const detail = error instanceof Error && error.message.trim() !== '' ? ` (${error.message.trim()})` : ''
      setImportError(`Could not compare the backup with your current data${detail}. Try again.`)
    }
  }

  async function runImport(mode: ImportMode) {
    if (!pendingBackup || applying) return
    setApplying(true)
    setImportError(null)
    setImportIssues([])
    setImportNotice(null)
    try {
      const result = await applyImport(db, pendingBackup, mode)
      const added = Object.values(result.inserted).reduce((sum, count) => sum + count, 0)
      setImportNotice({
        tone: 'success',
        text:
          mode === 'merge'
            ? `Import complete: ${added} ${added === 1 ? 'entry' : 'entries'} added, ${result.skipped} skipped.`
            : `Import complete: all data was replaced with ${added} ${added === 1 ? 'entry' : 'entries'}.`,
      })
      setReplaceDialogOpen(false)
      clearPendingImport()
      await reload()
      await refreshReminder()
    } catch (error) {
      const detail = error instanceof Error && error.message.trim() !== '' ? error.message.trim() : ''
      const fallback =
        error instanceof BackupImportError
          ? error.message
          : detail
            ? `Restore failed: ${detail} Nothing was changed.`
            : 'Restore failed. Nothing was changed. Try again.'
      setImportError(storageErrorMessage(error, fallback))
    } finally {
      setApplying(false)
    }
  }

  function handleImportConfirm() {
    if (!pendingBackup || !preview || applying) return
    if (importMode === 'replace') {
      setReplaceDialogOpen(true)
      return
    }
    void runImport('merge')
  }

  if (loading) {
    return (
      <section
        id="backup"
        aria-labelledby="backup-heading"
        className="flex scroll-mt-20 flex-col gap-6"
      >
        <BackupIntro />
        <p role="status" className="py-10 text-center text-sm text-text-muted">
          Loading backup tools…
        </p>
      </section>
    )
  }

  if (loadError || !data) {
    return (
      <section
        id="backup"
        aria-labelledby="backup-heading"
        className="flex scroll-mt-20 flex-col gap-6"
      >
        <BackupIntro />
        <EmptyState
          title="Could not load backup tools"
          description={loadError ?? 'Try again.'}
          action={
            <Button
              variant="primary"
              onClick={() => {
                setLoading(true)
                void reload()
              }}
            >
              Try again
            </Button>
          }
        />
      </section>
    )
  }

  return (
    <section
      id="backup"
      aria-labelledby="backup-heading"
      className="flex scroll-mt-20 flex-col gap-6"
    >
      <BackupIntro />

      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface-muted/40 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
          <div>
            <p className="text-xs text-text-muted">Last backup export</p>
            <p className="mt-0.5 text-sm font-medium text-text">
              {lastBackupAt ? formatDateTime(lastBackupAt) : 'No backup exported yet'}
            </p>
          </div>
          <div className="flex max-w-md items-start gap-2 text-xs text-text-muted">
            <ShieldCheck size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            <p>
              Your data lives in this browser only. Export files are not encrypted, so keep them
              in a safe place. TrackHire reminds you after {BACKUP_REMINDER_DAYS} days without an
              export.
            </p>
          </div>
        </div>

        <div
          id="backup-export"
          className="flex scroll-mt-24 flex-col divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface"
        >
          <div className="flex flex-col gap-4 p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
              <div className="max-w-xl">
                <h3 className="text-sm font-semibold text-text">Backup export</h3>
                <p className="mt-1 text-sm text-text-muted">
                  Save home-page counters and saved links in a JSON backup file or in simple,
                  readable plain text. Job portal links are always included. Tick the box to
                  include Cold DM links and their follow-up days too. Use the JSON file to restore
                  your data later.
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="primary"
                    onClick={() => void handleExportBackup()}
                    disabled={busy !== null}
                  >
                    <Download size={15} aria-hidden="true" />
                    {busy === 'backup' ? 'Exporting…' : 'Export JSON backup'}
                  </Button>
                  <Button
                    onClick={() => void handleTextExport()}
                    disabled={busy !== null}
                  >
                    <FileText size={15} aria-hidden="true" />
                    {busy === 'text' ? 'Exporting…' : 'Export plain text'}
                  </Button>
                </div>
                <p className="text-xs text-text-subtle">The file is saved by your browser.</p>
                <NoticeBanner notice={exportNotice} />
                <NoticeBanner notice={textNotice} />
              </div>
            </div>

            <label className="flex items-start gap-2 rounded-lg border border-border bg-surface-muted/40 px-3 py-2.5 text-sm">
              <input
                type="checkbox"
                checked={includeColdDm}
                onChange={(event) => setIncludeColdDm(event.target.checked)}
                disabled={busy !== null}
                className="mt-1"
              />
              <span>
                <span className="font-medium text-text">Include Cold DM links in exports</span>
                <span className="block text-xs text-text-muted">
                  Off: exports have job portal links only. On: JSON and plain text exports also
                  include Cold DM links and follow-up days.
                </span>
              </span>
            </label>
          </div>

        </div>

        <div
          id="backup-restore"
          className="flex scroll-mt-24 flex-col gap-4 rounded-xl border border-border bg-surface p-5"
        >
          <div className="max-w-xl">
            <h3 className="text-sm font-semibold text-text">Restore from JSON backup</h3>
            <p className="mt-1 text-sm text-text-muted">
              Choose a TrackHire JSON backup. TrackHire checks the whole file and shows a preview
              before anything changes. If the file is broken, the error tells you what is wrong.
            </p>
          </div>
          <div className="max-w-xl">
          <Field
            label="Choose backup file"
            htmlFor="backup-file"
            hint={`JSON files up to ${MAX_MB} MB. Nothing changes until you confirm.`}
          >
            <Input
              ref={fileInputRef}
              id="backup-file"
              type="file"
              accept=".json,application/json"
              onChange={(event) => void handleFileChange(event)}
              disabled={applying}
              className="h-auto max-w-full cursor-pointer py-1.5 text-xs file:mr-3 file:cursor-pointer file:rounded file:border-0 file:bg-surface-muted file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-text hover:file:bg-surface-hover"
            />
          </Field>
        </div>

        <NoticeBanner notice={importNotice} />

        {importError && (
          <div
            role="alert"
            className="rounded-md border border-danger/40 bg-danger-soft px-3 py-2 text-xs text-danger"
          >
            <p>{importError}</p>
            {importIssues.length > 0 && (
              <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
                {importIssues.map((issue, index) => (
                  <li key={`${issue}-${index}`}>{issue}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {pendingBackup && preview && (
          <div className="flex flex-col gap-4 border-t border-border pt-5">
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-sm font-semibold text-text">Backup preview</h4>
                <p className="text-xs text-text-subtle">{pendingFileName}</p>
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-text-subtle">Exported</dt>
                <dd className="font-medium text-text">{formatDateTime(preview.exportedAt)}</dd>
              </div>
              <div>
                <dt className="text-text-subtle">App version</dt>
                <dd className="font-medium text-text">{preview.appVersion}</dd>
              </div>
              <div>
                <dt className="text-text-subtle">Format</dt>
                <dd className="font-medium text-text">
                  v{pendingBackup.formatVersion} (schema v{pendingBackup.schemaVersion})
                </dd>
              </div>
              </dl>
            </div>

            <div>
            <h5 className="text-xs font-medium text-text-muted">Entries in this backup</h5>
            <dl className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-3">
              {TABLE_LABELS.map(({ key, label }) => (
                <div key={key} className="flex items-baseline justify-between gap-2">
                  <dt className="text-text-muted">{label}</dt>
                  <dd className="font-medium tabular-nums text-text">
                    {preview.counts[key]}
                    {importMode === 'merge' && preview.existing[key] > 0 && (
                      <span className="font-normal text-text-subtle">
                        {' '}
                        ({preview.existing[key]} existing)
                      </span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-xs text-text-muted">
              Home counters:{' '}
              {pendingBackup.data.searchCounts.applied} applied,{' '}
              {pendingBackup.data.searchCounts.outreach} outreach,{' '}
              {pendingBackup.data.searchCounts.replied} replied,{' '}
              {pendingBackup.data.searchCounts.interviews} interviews,{' '}
              {pendingBackup.data.searchCounts.rejected} rejected,{' '}
              {pendingBackup.data.searchCounts.offers} offers.
            </p>
            </div>

            <fieldset>
              <legend className="text-xs font-medium text-text-muted">Import mode</legend>
              <div className="mt-2 flex flex-col gap-2.5">
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="radio"
                    name="import-mode"
                    value="merge"
                    checked={importMode === 'merge'}
                    onChange={() => setImportMode('merge')}
                    disabled={applying}
                    className="mt-1"
                  />
                  <span>
                    <span className="font-medium text-text">Merge with current data</span>
                    <span className="block text-xs text-text-muted">
                      Adds saved links that are not in this browser yet. Links with an existing
                      ID are skipped and not changed. Home counters are filled only when this
                      browser has no counter values yet.
                    </span>
                  </span>
                </label>
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="radio"
                    name="import-mode"
                    value="replace"
                    checked={importMode === 'replace'}
                    onChange={() => setImportMode('replace')}
                    disabled={applying}
                    className="mt-1"
                  />
                  <span>
                    <span className="font-medium text-text">Replace all data</span>
                    <span className="block text-xs text-text-muted">
                      Deletes all saved links and home counters in this browser first, then writes
                      this backup. Saved links and counters that are not in the backup are lost.
                    </span>
                  </span>
                </label>
              </div>
            </fieldset>

            {importMode === 'merge' ? (
              <p className="text-xs text-text-muted">
                {preview.newRecords} new{' '}
                {preview.newRecords === 1 ? 'link will be added' : 'links will be added'}.
                Existing links are skipped. Existing home counters are kept (empty counters are
                filled from the backup).
              </p>
            ) : (
              <p className="text-xs text-danger">
                All saved links and home counters in this browser will be deleted and replaced
                with this backup ({preview.totalRecords}{' '}
                {preview.totalRecords === 1 ? 'link' : 'links'}). This cannot be undone. Export a
                backup of your current data first if you need it.
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <Button onClick={clearPendingImport} disabled={applying}>
                Cancel
              </Button>
              <Button
                variant={importMode === 'replace' ? 'danger' : 'primary'}
                onClick={handleImportConfirm}
                disabled={applying}
              >
                <Upload size={15} aria-hidden="true" />
                {applying
                  ? 'Importing…'
                  : importMode === 'replace'
                    ? 'Replace all data'
                    : 'Merge backup'}
              </Button>
            </div>
          </div>
        )}
        </div>
      </div>

      <ConfirmDialog
        open={replaceDialogOpen}
        onClose={() => {
          if (!applying) setReplaceDialogOpen(false)
        }}
        onConfirm={() => void runImport('replace')}
        title="Replace all data?"
        confirmLabel="Replace all data"
        danger
        busy={applying}
        error={replaceDialogOpen ? importError : null}
      >
        <p>
          This deletes all saved links and home counters in this browser, then writes the backup
          &ldquo;{pendingFileName}&rdquo;.
        </p>
        <p>It cannot be undone. Export a backup of your current data first if you need it.</p>
      </ConfirmDialog>
    </section>
  )
}
