import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import {
  Briefcase,
  Check,
  Copy,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  Trash2,
  Upload,
  type LucideIcon,
} from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { cn } from '@/lib/cn'
import { RepositoryError } from '@/db/repositories/errors'
import { savedLinkRepository } from '@/db/repositories/savedLinks'
import {
  MAX_FOLLOW_UP_DAYS,
  describeLink,
  followUpDateFrom,
  parseFollowUpDays,
} from '@/lib/links'
import { formatDateOnly } from '@/lib/format'
import type { ISODate, SavedLink, SavedLinkKind } from '@/types/domain'

interface LinkKindConfig {
  title: string
  description: string
  empty: string
  urlLabel: string
  icon: LucideIcon
  iconTone: string
}

const KIND_CONFIG: Record<SavedLinkKind, LinkKindConfig> = {
  jobPortal: {
    title: 'Job portal links',
    description: 'Paste a job link from any portal. It stays saved here.',
    empty: 'No job links yet. Paste one above and save it.',
    urlLabel: 'Job portal link',
    icon: Briefcase,
    iconTone: 'bg-surface-muted text-text-muted',
  },
  coldDm: {
    title: 'Cold DM links',
    description: 'Save a chat link and set how many days later to follow up.',
    empty: 'No cold DM links yet. Paste a chat link above.',
    urlLabel: 'Cold DM chat link',
    icon: MessageCircle,
    iconTone: 'bg-accent-soft text-accent',
  },
}

export interface SavedLinksSectionProps {
  kind: SavedLinkKind
  items: SavedLink[]
  today: ISODate
  onChanged: () => void | Promise<void>
}

function FollowUpBadge({ link, today }: { link: SavedLink; today: ISODate }) {
  const date = followUpDateFrom(link.createdAt, link.followUpDays)
  if (!date) return null
  if (link.followUpDone) {
    return (
      <Badge tone="success" className="shrink-0 px-1.5 py-0 text-[11px]">
        Follow-up done
      </Badge>
    )
  }
  if (date < today) {
    return (
      <Badge tone="danger" className="shrink-0 px-1.5 py-0 text-[11px]">
        Follow up overdue · {formatDateOnly(date)}
      </Badge>
    )
  }
  if (date === today) {
    return (
      <Badge tone="warning" className="shrink-0 px-1.5 py-0 text-[11px]">
        Follow up today
      </Badge>
    )
  }
  return (
    <Badge className="shrink-0 px-1.5 py-0 text-[11px]">
      Follow up {formatDateOnly(date)}
    </Badge>
  )
}

const iconButtonClass =
  'inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium text-text-muted transition-colors hover:bg-surface-hover hover:text-text disabled:cursor-not-allowed disabled:opacity-50 sm:h-7 sm:w-7 sm:px-0'

const iconButtonLabelClass = 'sm:sr-only'

const LINKS_PER_COLUMN = 15

function chunkLinks(items: SavedLink[]): SavedLink[][] {
  const columns: SavedLink[][] = []
  for (let index = 0; index < items.length; index += LINKS_PER_COLUMN) {
    columns.push(items.slice(index, index + LINKS_PER_COLUMN))
  }
  return columns
}

export function SavedLinksSection({ kind, items, today, onChanged }: SavedLinksSectionProps) {
  const config = KIND_CONFIG[kind]
  const Icon = config.icon
  const headingId = useId()
  const urlInputId = useId()
  const daysInputId = useId()

  const [url, setUrl] = useState('')
  const [days, setDays] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [errorNonce, setErrorNonce] = useState(0)
  const [saving, setSaving] = useState(false)
  const [removingId, setRemovingId] = useState<string | null>(null)
  const [togglingDoneId, setTogglingDoneId] = useState<string | null>(null)
  const [addingFollowUpId, setAddingFollowUpId] = useState<string | null>(null)
  const [followUpDraft, setFollowUpDraft] = useState('')
  const [savingFollowUpId, setSavingFollowUpId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editUrl, setEditUrl] = useState('')
  const [editDays, setEditDays] = useState('')
  const [savingEditId, setSavingEditId] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (copyTimer.current) clearTimeout(copyTimer.current)
    },
    [],
  )

  function showError(message: string) {
    setError(message)
    setErrorNonce((value) => value + 1)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    if (url.trim() === '') {
      showError('Paste a link first.')
      return
    }

    let followUpDays: number | undefined
    if (kind === 'coldDm') {
      const parsed = parseFollowUpDays(days)
      if (!parsed.ok) {
        showError(`Follow-up days must be a whole number from 1 to ${MAX_FOLLOW_UP_DAYS}.`)
        return
      }
      followUpDays = parsed.days
    }

    const submittedUrl = url
    const submittedDays = days
    setSaving(true)
    setError(null)
    try {
      await savedLinkRepository.create({ kind, url: submittedUrl, followUpDays })
      setUrl((current) => (current === submittedUrl ? '' : current))
      setDays((current) => (current === submittedDays ? '' : current))
      await onChanged()
    } catch (caught) {
      showError(
        caught instanceof RepositoryError
          ? caught.message
          : 'Could not save the link. It was not saved. Try again.',
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleCopy(link: SavedLink) {
    try {
      await navigator.clipboard.writeText(link.url)
      setCopiedId(link.id)
      if (copyTimer.current) clearTimeout(copyTimer.current)
      copyTimer.current = setTimeout(() => setCopiedId(null), 1600)
    } catch {
      showError('Could not copy the link.')
    }
  }

  async function handleToggleDone(link: SavedLink) {
    if (togglingDoneId) return
    setTogglingDoneId(link.id)
    setError(null)
    try {
      await savedLinkRepository.setFollowUpDone(link.id, !link.followUpDone)
      await onChanged()
    } catch (caught) {
      showError(
        caught instanceof RepositoryError
          ? caught.message
          : 'Could not update the follow-up. Try again.',
      )
    } finally {
      setTogglingDoneId(null)
    }
  }

  function startAddingFollowUp(link: SavedLink) {
    setAddingFollowUpId(link.id)
    setFollowUpDraft('')
    setError(null)
  }

  function cancelAddingFollowUp() {
    if (savingFollowUpId) return
    setAddingFollowUpId(null)
    setFollowUpDraft('')
  }

  async function handleSetFollowUp(event: FormEvent<HTMLFormElement>, link: SavedLink) {
    event.preventDefault()
    if (savingFollowUpId) return
    const parsed = parseFollowUpDays(followUpDraft)
    if (!parsed.ok || parsed.days === undefined) {
      showError(`Follow-up days must be a whole number from 1 to ${MAX_FOLLOW_UP_DAYS}.`)
      return
    }
    setSavingFollowUpId(link.id)
    setError(null)
    try {
      await savedLinkRepository.setFollowUpDays(link.id, parsed.days)
      setAddingFollowUpId(null)
      setFollowUpDraft('')
      await onChanged()
    } catch (caught) {
      showError(
        caught instanceof RepositoryError
          ? caught.message
          : 'Could not add the follow-up. Try again.',
      )
    } finally {
      setSavingFollowUpId(null)
    }
  }

  function startEditing(link: SavedLink) {
    setEditingId(link.id)
    setEditUrl(link.url)
    setEditDays(link.followUpDays ? String(link.followUpDays) : '')
    setAddingFollowUpId(null)
    setError(null)
  }

  function cancelEditing() {
    if (savingEditId) return
    setEditingId(null)
    setEditUrl('')
    setEditDays('')
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>, link: SavedLink) {
    event.preventDefault()
    if (savingEditId) return
    if (editUrl.trim() === '') {
      showError('Paste a link first.')
      return
    }

    let followUpDays: number | undefined
    if (kind === 'coldDm') {
      const parsed = parseFollowUpDays(editDays)
      if (!parsed.ok) {
        showError(`Follow-up days must be a whole number from 1 to ${MAX_FOLLOW_UP_DAYS}.`)
        return
      }
      followUpDays = parsed.days
    }

    setSavingEditId(link.id)
    setError(null)
    try {
      await savedLinkRepository.update(link.id, { url: editUrl, followUpDays })
      setEditingId((current) => (current === link.id ? null : current))
      setEditUrl('')
      setEditDays('')
      await onChanged()
    } catch (caught) {
      showError(
        caught instanceof RepositoryError
          ? caught.message
          : 'Could not update the link. Try again.',
      )
    } finally {
      setSavingEditId(null)
    }
  }

  async function handleRemove(link: SavedLink) {
    if (removingId) return
    setRemovingId(link.id)
    setError(null)
    try {
      await savedLinkRepository.remove(link.id)
      await onChanged()
    } catch (caught) {
      showError(
        caught instanceof RepositoryError
          ? caught.message
          : 'Could not remove the link. Try again.',
      )
    } finally {
      setRemovingId(null)
    }
  }

  const sectionId = kind === 'jobPortal' ? 'job-portal-links' : 'cold-dm-links'

  return (
    <section
      id={sectionId}
      aria-labelledby={headingId}
      className="flex scroll-mt-40 flex-col overflow-hidden rounded-xl border border-border bg-surface transition-colors hover:border-border-strong/70"
    >
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden="true"
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border',
              config.iconTone,
            )}
          >
            <Icon size={16} strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <h2 id={headingId} className="text-sm font-semibold tracking-tight text-text">
              {config.title}
            </h2>
            <p className="mt-0.5 text-xs text-text-muted">{config.description}</p>
          </div>
        </div>
        <Badge
          aria-label={`${items.length} saved ${items.length === 1 ? 'link' : 'links'}`}
          className="shrink-0 tabular-nums"
        >
          {items.length}
        </Badge>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-3 px-4">
        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <div
            className={cn(
              'relative min-w-0 flex-1',
              kind === 'coldDm' && 'w-full sm:w-auto',
            )}
          >
            <label htmlFor={urlInputId} className="sr-only">
              {config.urlLabel}
            </label>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-text-subtle"
            >
              <Icon size={14} strokeWidth={1.75} />
            </span>
            <Input
              id={urlInputId}
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              value={url}
              onChange={(event) => {
                setUrl(event.target.value)
                if (error) setError(null)
              }}
              aria-invalid={Boolean(error)}
              className={cn(
                'h-10 rounded-lg bg-surface-muted/40 pl-9 text-[13px]',
                error && `border-danger ${errorNonce ? 'animate-shake' : ''}`,
              )}
            />
          </div>

          {kind === 'coldDm' && (
            <div className="relative min-w-0 flex-1 sm:w-32 sm:flex-none">
              <label htmlFor={daysInputId} className="sr-only">
                Follow-up days
              </label>
              <Input
                id={daysInputId}
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_FOLLOW_UP_DAYS}
                step={1}
                value={days}
                onChange={(event) => setDays(event.target.value)}
                placeholder="3"
                title={`Follow up after this many days (1–${MAX_FOLLOW_UP_DAYS})`}
                className="h-10 rounded-lg bg-surface-muted/40 pl-3 pr-10 text-[13px] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[11px] text-text-subtle"
              >
                days
              </span>
            </div>
          )}

          <Button
            variant="primary"
            type="submit"
            disabled={saving || url.trim() === ''}
            className="h-10 shrink-0 rounded-lg px-4 transition-transform active:scale-[0.97]"
            aria-label={saving ? 'Saving link' : `Save ${config.urlLabel.toLowerCase()}`}
          >
            {saving ? (
              <Loader2 size={15} className="animate-spin" aria-hidden="true" />
            ) : (
              <Upload size={15} aria-hidden="true" />
            )}
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>

        {error && (
          <p
            key={errorNonce}
            role="alert"
            className="animate-link-in mt-2 text-xs text-danger"
          >
            {error}
          </p>
        )}
      </form>

      <div className="mt-4 flex-1 border-t border-border">
        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-1 px-4 py-7 text-center">
            <Icon size={18} strokeWidth={1.5} className="text-text-subtle" aria-hidden="true" />
            <p className="text-xs text-text-muted">{config.empty}</p>
          </div>
        ) : (
          <div className="grid items-start gap-x-4 md:grid-cols-2">
            {chunkLinks(items).map((column, columnIndex) => (
              <ul key={columnIndex} className="divide-y divide-border">
                {column.map((link) => {
                  const { host, path } = describeLink(link.url)
                  const removing = removingId === link.id
                  const togglingDone = togglingDoneId === link.id
                  const copied = copiedId === link.id
                  const canCompleteFollowUp = kind === 'coldDm' && Boolean(link.followUpDays)
                  const canAddFollowUp = kind === 'coldDm' && !link.followUpDays
                  const addingFollowUp = addingFollowUpId === link.id
                  const savingFollowUp = savingFollowUpId === link.id
                  const editing = editingId === link.id
                  const savingEdit = savingEditId === link.id
                  return (
                    <li
                      key={link.id}
                      className="animate-link-in group px-4 py-2.5 transition-colors hover:bg-surface-hover/60"
                    >
                      {editing ? (
                        <form
                          onSubmit={(event) => void handleSaveEdit(event, link)}
                          noValidate
                          className="flex flex-col gap-2"
                        >
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                            <div className="min-w-0 flex-1">
                              <label htmlFor={`edit-url-${link.id}`} className="sr-only">
                                Edit {kind === 'coldDm' ? 'cold DM chat' : 'job portal'} link
                              </label>
                              <Input
                                id={`edit-url-${link.id}`}
                                type="url"
                                inputMode="url"
                                autoComplete="off"
                                spellCheck={false}
                                value={editUrl}
                                onChange={(event) => {
                                  setEditUrl(event.target.value)
                                  if (error) setError(null)
                                }}
                                aria-label={`Edit link URL for ${host}`}
                                className="h-9 rounded-lg bg-surface-muted/40 px-3 text-[13px]"
                              />
                            </div>
                            {kind === 'coldDm' && (
                              <div className="relative w-full sm:w-32">
                                <label
                                  htmlFor={`edit-days-${link.id}`}
                                  className="sr-only"
                                >
                                  Edit follow-up days
                                </label>
                                <Input
                                  id={`edit-days-${link.id}`}
                                  type="number"
                                  inputMode="numeric"
                                  min={1}
                                  max={MAX_FOLLOW_UP_DAYS}
                                  step={1}
                                  value={editDays}
                                  onChange={(event) => setEditDays(event.target.value)}
                                  placeholder="3"
                                  title={`Follow up after this many days (1–${MAX_FOLLOW_UP_DAYS})`}
                                  aria-label={`Edit follow-up days for ${host}`}
                                  className="h-9 rounded-lg bg-surface-muted/40 pl-3 pr-10 text-[13px] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                />
                                <span
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[11px] text-text-subtle"
                                >
                                  days
                                </span>
                              </div>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              type="submit"
                              variant="primary"
                              size="sm"
                              disabled={savingEdit || editUrl.trim() === ''}
                              aria-label={`Save changes for ${host}`}
                            >
                              {savingEdit ? (
                                <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                              ) : null}
                              {savingEdit ? 'Saving…' : 'Save changes'}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              onClick={cancelEditing}
                              disabled={savingEdit}
                              aria-label={`Cancel editing ${host}`}
                            >
                              Cancel
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <a
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex min-w-0 flex-1 flex-col rounded-sm py-0.5"
                          >
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="truncate text-sm font-medium text-text decoration-text-subtle underline-offset-2 group-hover:underline">
                                {host}
                              </span>
                              {kind === 'coldDm' && <FollowUpBadge link={link} today={today} />}
                            </span>
                            <span className="truncate text-xs text-text-subtle">
                              {path || link.url}
                            </span>
                          </a>

                          <div className="flex flex-wrap items-center gap-1 sm:shrink-0 sm:flex-nowrap sm:gap-0.5">
                            {canAddFollowUp && !addingFollowUp && (
                              <button
                                type="button"
                                onClick={() => startAddingFollowUp(link)}
                                disabled={savingFollowUpId !== null}
                                aria-label={`Add follow-up days for ${host}`}
                                title="Add follow-up days"
                                className={cn(iconButtonClass, 'hover:text-accent')}
                              >
                                <Plus size={15} aria-hidden="true" />
                                <span className={iconButtonLabelClass}>Follow-up</span>
                              </button>
                            )}
                            {canCompleteFollowUp && (
                              <button
                                type="button"
                                onClick={() => void handleToggleDone(link)}
                                disabled={togglingDone}
                                aria-pressed={Boolean(link.followUpDone)}
                                aria-label={
                                  link.followUpDone
                                    ? `Mark ${host} follow-up as not done`
                                    : `Mark ${host} follow-up as done`
                                }
                                title={
                                  link.followUpDone ? 'Mark as not done' : 'Mark follow-up as done'
                                }
                                className={cn(
                                  iconButtonClass,
                                  link.followUpDone
                                    ? 'bg-success-soft text-success hover:bg-success-soft/80 hover:text-success'
                                    : 'hover:text-success',
                                )}
                              >
                                {togglingDone ? (
                                  <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                                ) : (
                                  <Check size={15} aria-hidden="true" />
                                )}
                                <span className={iconButtonLabelClass}>
                                  {link.followUpDone ? 'Undo' : 'Done'}
                                </span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => startEditing(link)}
                              className={iconButtonClass}
                              aria-label={`Edit ${host} link`}
                              title="Edit link"
                            >
                              <Pencil size={14} aria-hidden="true" />
                              <span className={iconButtonLabelClass}>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleCopy(link)}
                              className={iconButtonClass}
                              aria-label={copied ? 'Link copied' : `Copy ${host} link`}
                              title={copied ? 'Copied' : 'Copy link'}
                            >
                              {copied ? (
                                <Check size={14} aria-hidden="true" />
                              ) : (
                                <Copy size={14} aria-hidden="true" />
                              )}
                              <span className={iconButtonLabelClass}>
                                {copied ? 'Copied' : 'Copy'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleRemove(link)}
                              disabled={removing}
                              className={cn(iconButtonClass, 'hover:text-danger')}
                              aria-label={`Remove ${host} link`}
                              title="Remove link"
                            >
                              {removing ? (
                                <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                              ) : (
                                <Trash2 size={14} aria-hidden="true" />
                              )}
                              <span className={iconButtonLabelClass}>Remove</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {addingFollowUp && (
                        <form
                          onSubmit={(event) => void handleSetFollowUp(event, link)}
                          noValidate
                          className="mt-2 flex flex-wrap items-center gap-2 rounded-md border border-border bg-surface-muted/30 px-2 py-1.5"
                        >
                          <label
                            htmlFor={`follow-up-days-${link.id}`}
                            className="text-xs font-medium text-text-muted"
                          >
                            Follow-up days
                          </label>
                          <Input
                            id={`follow-up-days-${link.id}`}
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={MAX_FOLLOW_UP_DAYS}
                            step={1}
                            value={followUpDraft}
                            onChange={(event) => {
                              setFollowUpDraft(event.target.value)
                              if (error) setError(null)
                            }}
                            placeholder="3"
                            autoFocus
                            aria-label={`Follow-up days for ${host}`}
                            className="h-8 w-20 rounded-md bg-surface px-2 text-xs [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                          />
                          <Button
                            type="submit"
                            variant="primary"
                            size="sm"
                            disabled={savingFollowUp || followUpDraft.trim() === ''}
                            aria-label={`Save follow-up days for ${host}`}
                          >
                            {savingFollowUp ? (
                              <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                            ) : null}
                            Save
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={cancelAddingFollowUp}
                            disabled={savingFollowUp}
                            aria-label={`Cancel adding follow-up days for ${host}`}
                          >
                            Cancel
                          </Button>
                        </form>
                      )}
                    </li>
                  )
                })}
              </ul>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
