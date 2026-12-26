import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field } from '@/components/ui/Field'
import { Input } from '@/components/ui/Input'
import { resumeVersionRepository } from '@/db/repositories/resumeVersions'
import type { ResumeVersion } from '@/types/domain'

export function ResumeVersionsSection() {
  const [versions, setVersions] = useState<ResumeVersion[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [addError, setAddError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<ResumeVersion | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      setVersions(await resumeVersionRepository.list())
      setLoadError(null)
    } catch {
      setLoadError('Could not load resume versions from browser storage. Try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  async function handleAddResume(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const name = newName.trim()
    if (!name) {
      setAddError('Enter a resume version name.')
      return
    }
    const duplicate = (versions ?? []).some(
      (version) => version.name.toLowerCase() === name.toLowerCase(),
    )
    if (duplicate) {
      setAddError('A resume version with this name already exists.')
      return
    }
    setAddError(null)
    setSaving(true)
    try {
      await resumeVersionRepository.create({ name })
      setNewName('')
      await reload()
    } catch {
      setAddError('Could not save the resume version. Try again.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteResume() {
    if (!pendingDelete || deleteBusy) return
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      await resumeVersionRepository.remove(pendingDelete.id)
      setPendingDelete(null)
      await reload()
    } catch {
      setDeleteError('Could not delete the resume version. Try again.')
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <section aria-labelledby="resumes-heading" className="max-w-xl">
      <h2 id="resumes-heading" className="text-sm font-semibold text-text">
        Resume versions
      </h2>
      <p className="mt-1 text-sm text-text-muted">
        Add resume versions once, then link them to applications. Deleting a version keeps
        applications and removes the link.
      </p>

      {loading ? (
        <p role="status" className="py-6 text-center text-sm text-text-muted">
          Loading resume versions…
        </p>
      ) : loadError || !versions ? (
        <EmptyState
          title="Could not load resume versions"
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
      ) : (
        <>
          {versions.length === 0 ? (
            <p className="mt-3 text-sm text-text-muted">No resume versions yet. Add one below.</p>
          ) : (
            <ul aria-label="Resume versions" className="mt-3 flex flex-col gap-2">
              {versions.map((version) => (
                <li
                  key={version.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2"
                >
                  <span className="min-w-0 break-words text-sm font-medium text-text">
                    {version.name}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Delete resume version: ${version.name}`}
                    onClick={() => {
                      setDeleteError(null)
                      setPendingDelete(version)
                    }}
                    className="-mr-1.5 px-2 text-text-muted hover:text-danger"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          )}

          <form
            onSubmit={(event) => void handleAddResume(event)}
            className="mt-4 flex flex-col gap-1.5 border-t border-border pt-4"
          >
            <Field
              label="Add resume version"
              htmlFor="new-resume-name"
              error={addError ?? undefined}
            >
              <div className="flex flex-wrap items-start gap-2">
                <Input
                  id="new-resume-name"
                  value={newName}
                  onChange={(event) => setNewName(event.target.value)}
                  placeholder="e.g. Backend resume"
                  maxLength={80}
                  disabled={saving}
                  className="min-w-40 flex-1"
                />
                <Button type="submit" disabled={saving}>
                  {saving ? 'Adding…' : 'Add resume'}
                </Button>
              </div>
            </Field>
            <p className="text-[11px] text-text-subtle">
              Link a resume version to an application on the application form.
            </p>
          </form>
        </>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        onClose={() => {
          if (!deleteBusy) setPendingDelete(null)
        }}
        onConfirm={() => void handleDeleteResume()}
        title="Delete resume version"
        confirmLabel="Delete resume version"
        danger
        busy={deleteBusy}
        error={deleteError}
      >
        <p>
          Applications that use &ldquo;{pendingDelete?.name}&rdquo; stay in your records. They will
          no longer have a resume version linked.
        </p>
        <p>This cannot be undone.</p>
      </ConfirmDialog>
    </section>
  )
}
