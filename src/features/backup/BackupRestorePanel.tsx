import { useCallback, useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { Download, FileSpreadsheet, Info, ShieldCheck, Upload } from 'lucide-react'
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
import { useThemeStore } from '@/stores/themeStore'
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
import { buildCsvExport, type CsvKind } from '@/services/backup/csv'

type Notice = { tone: 'success' | 'warning' | 'error'; text: string }

const TABLE_LABELS: { key: BackupDataKey; label: string }[] = [
  { key: 'companies', label: 'Companies' },
  { key: 'applications', label: 'Applications' },
  { key: 'contacts', label: 'Contacts' },
  { key: 'outreach', label: 'Outreach' },
  { key: 'interviews', label: 'Interviews' },
  { key: 'followUps', label: 'Follow-ups' },
  { key: 'resumeVersions', label: 'Resume versions' },
  { key: 'activityEvents', label: 'Activity events' },
  { key: 'preferences', label: 'Preferences' },
]

const CSV_OPTIONS: { kind: CsvKind; label: string; description: string }[] = [
  {
    kind: 'applications',
    label: 'Applications',
    description: 'One row per application with company, status, source, and resume.',
  },
  {
    kind: 'counters',
    label: 'Home counters',
    description: 'Your home-page tally totals in one row for spreadsheets.',
  },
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

function Section({
  title,
  children,
  className,
}: {
  title: string
  children: ReactNode
  className?: string
}) {
  return (
    <section
      aria-label={title}
      className={cn('min-w-0 rounded-xl border border-border bg-surface p-5', className)}
    >
      <h2 className="text-sm font-semibold text-text">{title}</h2>
      {children}
    </section>
  )
}

function BackupIntro() {
  return (
    <div className="max-w-2xl">
      <h2 id="backup-heading" className="text-sm font-semibold text-text">
        Backup &amp; Restore
      </h2>
      <p className="mt-1 text-sm text-text-muted">
        Export a JSON backup with every record and home-page counter, restore it, or save CSV
        files. All files are made in this browser.
      </p>
    </div>
  )
}

export function BackupRestorePanel() {
  const [data, setData] = useState<BackupData | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const [exportNotice, setExportNotice] = useState<Notice | null>(null)
  const [csvNotice, setCsvNotice] = useState<Notice | null>(null)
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

  const markExported = useBackupReminderStore((state) => state.markExported)
  const refreshReminder = useBackupReminderStore((state) => state.refresh)

  const reload = useCallback(async () => {
    try {
      setData(await collectBackupData())
      setLoadError(null)
    } catch {
      setLoadError('Could not read your records from browser storage. Try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  const lastBackupRaw = data?.preferences.find((item) => item.key === 'lastBackupAt')?.value
  const lastBackupAt =
    typeof lastBackupRaw === 'string' && isIsoInstant(lastBackupRaw) ? lastBackupRaw : null

  async function handleExportBackup() {
    if (busy) return
    setBusy('backup')
    setExportNotice(null)
    try {
      const backup = await createBackup()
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

  async function handleCsvExport(kind: CsvKind) {
    if (busy) return
    setBusy(`csv-${kind}`)
    setCsvNotice(null)
    try {
      const snapshot = await collectBackupData()
      const csv = buildCsvExport(kind, snapshot, todayLocalDate())
      downloadTextFile(csv.filename, csv.content, 'text/csv;charset=utf-8')
      setCsvNotice({
        tone: 'success',
        text: `${csv.filename} exported (${csv.rowCount} ${csv.rowCount === 1 ? 'row' : 'rows'}).`,
      })
    } catch (error) {
      setCsvNotice({
        tone: 'error',
        text: storageErrorMessage(error, 'Could not export the CSV file. Try again.'),
      })
    } finally {
      setBusy(null)
    }
  }

  function clearPendingImport() {
    setPendingFileName(null)
    setPendingBackup(null)
    setPreview(null)
    setImportError(null)
    setImportIssues([])
    setReplaceDialogOpen(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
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
      event.target.value = ''
      return
    }

    let text: string
    try {
      text = await file.text()
    } catch {
      setImportError('Could not read the file. Try again.')
      event.target.value = ''
      return
    }
    event.target.value = ''

    const parsed = parseBackupText(text, { maxBytes: MAX_BACKUP_FILE_BYTES })
    if (!parsed.ok) {
      setImportError(parsed.message)
      setImportIssues(parsed.issues ?? [])
      return
    }

    try {
      const nextPreview = await previewImport(db, parsed.backup)
      setPendingFileName(file.name)
      setPendingBackup(parsed.backup)
      setPreview(nextPreview)
      setImportMode('merge')
    } catch {
      setImportError('Could not compare the backup with your current data. Try again.')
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
      if (mode === 'replace') await useThemeStore.getState().init()
      await refreshReminder()
    } catch (error) {
      const fallback =
        error instanceof BackupImportError
          ? `${error.message} Nothing was changed.`
          : 'Import failed. Nothing was changed. Try again.'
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
    if (preview.mergeBlocked) return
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

  const mergeConflictNames = preview
    ? preview.companyNameConflicts.slice(0, 3).map((name) => `"${name}"`).join(', ')
    : ''
  const mergeConflictMore =
    preview && preview.companyNameConflicts.length > 3
      ? ` and ${preview.companyNameConflicts.length - 3} more`
      : ''

  return (
    <section
      id="backup"
      aria-labelledby="backup-heading"
      className="flex scroll-mt-20 flex-col gap-6"
    >
      <BackupIntro />

      <section aria-label="Backup status" className="rounded-xl border border-border bg-surface p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs text-text-muted">Last backup export</p>
            <p className="mt-0.5 text-sm font-medium text-text">
              {lastBackupAt ? formatDateTime(lastBackupAt) : 'No backup exported yet'}
            </p>
          </div>
          <div className="flex max-w-md items-start gap-2 text-xs text-text-muted">
            <ShieldCheck size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            <p>
              Your records live in this browser only. A backup file is plain JSON and is not
              encrypted, so keep it in a safe place. TrackHire reminds you after{' '}
              {BACKUP_REMINDER_DAYS} days without an export.
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-5 [&>*]:min-w-0">
        <Section title="JSON backup" className="lg:col-span-2">
          <p className="mt-1 text-sm text-text-muted">
            Save all records, home-page counters, activity history, and preferences in one
            versioned file. Use this file to move TrackHire to another browser or to restore your
            data later.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              onClick={() => void handleExportBackup()}
              disabled={busy !== null}
            >
              <Download size={15} aria-hidden="true" />
              {busy === 'backup' ? 'Exporting…' : 'Export JSON backup'}
            </Button>
            <p className="text-xs text-text-subtle">The file is saved by your browser.</p>
          </div>
          <NoticeBanner notice={exportNotice} className="mt-3" />
        </Section>

        <Section title="CSV export" className="lg:col-span-3">
          <p className="mt-1 text-sm text-text-muted">
            Export flat files for spreadsheets. Each file covers one data set with clear headers.
          </p>
          <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {CSV_OPTIONS.map((option) => (
              <li key={option.kind} className="flex flex-col gap-2 rounded-lg border border-border bg-surface-muted/20 px-3 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium text-text">{option.label}</p>
                  <Button
                    aria-label={`Export ${option.label} CSV`}
                    onClick={() => void handleCsvExport(option.kind)}
                    disabled={busy !== null}
                    size="sm"
                  >
                    <FileSpreadsheet size={13} aria-hidden="true" />
                    {busy === `csv-${option.kind}` ? 'Exporting…' : 'Export CSV'}
                  </Button>
                </div>
                <p className="text-xs text-text-muted">{option.description}</p>
              </li>
            ))}
          </ul>
          <p className="mt-2 flex items-start gap-1.5 text-[11px] text-text-subtle">
            <Info size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              CSV files are UTF-8. Cells that begin with =, +, -, or @ are prefixed with an
              apostrophe so spreadsheet apps do not run them as formulas.
            </span>
          </p>
          <NoticeBanner notice={csvNotice} className="mt-3" />
        </Section>
      </div>

      <Section title="Restore from JSON backup">
        <p className="mt-1 text-sm text-text-muted">
          Choose a TrackHire backup file. TrackHire checks the whole file and shows a preview before
          anything changes.
        </p>
        <div className="mt-3 max-w-xl">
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

        <NoticeBanner notice={importNotice} className="mt-3" />

        {importError && (
          <div
            role="alert"
            className="mt-3 rounded-md border border-danger/40 bg-danger-soft px-3 py-2 text-xs text-danger"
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
          <div className="mt-4 rounded-md border border-border bg-surface-muted/40 p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-text">Backup preview</h3>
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

            <h4 className="mt-3 text-xs font-medium text-text-muted">Entries in this backup</h4>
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

            <fieldset className="mt-4">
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
                      Adds entries that are not in this browser yet. Entries with an existing ID or
                      preference key are skipped and not changed. Home counters are restored only
                      when this browser has no counter values yet.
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
                      Deletes all current records, activity events, preferences, and home counters
                      in this browser first, then writes this backup.
                    </span>
                  </span>
                </label>
              </div>
            </fieldset>

            {importMode === 'merge' ? (
              preview.mergeBlocked ? (
                <p role="alert" className="mt-3 text-xs text-danger">
                  Merge is blocked: the company {mergeConflictNames}
                  {mergeConflictMore} already exists in this browser with a different ID. Choose
                  &ldquo;Replace all data&rdquo; instead, or cancel and edit the backup.
                </p>
              ) : (
                <p className="mt-3 text-xs text-text-muted">
                  {preview.newRecords} new{' '}
                  {preview.newRecords === 1 ? 'entry will be added' : 'entries will be added'}.
                  Existing entries are skipped. Existing preferences and home counters are kept
                  (empty counters are filled from the backup).
                </p>
              )
            ) : (
              <p className="mt-3 text-xs text-danger">
                All current records, activity events, preferences, and home counters in this
                browser will be deleted and replaced with this backup ({preview.totalRecords}{' '}
                {preview.totalRecords === 1 ? 'record' : 'records'} and {preview.preferenceCount}{' '}
                {preview.preferenceCount === 1 ? 'preference' : 'preferences'}). This cannot be
                undone. Export a backup of your current data first if you need it.
              </p>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={clearPendingImport} disabled={applying}>
                Cancel
              </Button>
              <Button
                variant={importMode === 'replace' ? 'danger' : 'primary'}
                onClick={handleImportConfirm}
                disabled={applying || (importMode === 'merge' && preview.mergeBlocked)}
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
      </Section>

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
          This deletes all current records, activity events, preferences, and home counters in this
          browser, then writes the backup &ldquo;{pendingFileName}&rdquo;.
        </p>
        <p>It cannot be undone. Export a backup of your current data first if you need it.</p>
      </ConfirmDialog>
    </section>
  )
}
