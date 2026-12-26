import { Link } from 'react-router-dom'
import { Pencil, Trash2 } from 'lucide-react'
import type { Application, ApplicationStatus } from '@/types/domain'
import { formatDateOnly, formatDateTime } from '@/lib/format'
import { StatusSelect } from '@/features/applications/StatusSelect'
import { Button } from '@/components/ui/Button'

export interface ApplicationCollectionProps {
  applications: Application[]
  companyName: (companyId: string) => string
  onStatusChange: (application: Application, status: ApplicationStatus) => void
  onEdit: (application: Application) => void
  onDelete: (application: Application) => void
  statusBusyId: string | null
  view: 'table' | 'list'
}

function RowActions({
  application,
  companyLabel,
  onEdit,
  onDelete,
}: {
  application: Application
  companyLabel: string
  onEdit: (application: Application) => void
  onDelete: (application: Application) => void
}) {
  const label = `${application.position} at ${companyLabel}`
  return (
    <div className="flex items-center justify-end gap-1">
      <Link
        to={`/applications/${application.id}`}
        className="inline-flex h-8 items-center rounded-md px-2 text-xs font-medium text-accent hover:bg-accent-soft"
        aria-label={`Open ${application.position}`}
      >
        Open
      </Link>
      <button
        type="button"
        onClick={() => onEdit(application)}
        className="rounded-md p-1.5 text-text-muted hover:bg-surface-hover hover:text-text"
        aria-label={`Edit ${label}`}
        title="Edit"
      >
        <Pencil size={14} aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => onDelete(application)}
        className="rounded-md p-1.5 text-text-muted hover:bg-danger-soft hover:text-danger"
        aria-label={`Delete ${label}`}
        title="Delete"
      >
        <Trash2 size={14} aria-hidden="true" />
      </button>
    </div>
  )
}

export function ApplicationCollection({
  applications,
  companyName,
  onStatusChange,
  onEdit,
  onDelete,
  statusBusyId,
  view,
}: ApplicationCollectionProps) {
  if (view === 'list') {
    return (
      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        <ul className="divide-y divide-border">
          {applications.map((application) => (
            <li
              key={application.id}
              className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4"
            >
              <div className="min-w-0 flex-1">
                <Link
                  to={`/applications/${application.id}`}
                  className="block truncate text-sm font-medium text-text hover:text-accent"
                >
                  {application.position}
                </Link>
                <p className="truncate text-xs text-text-muted">
                  {companyName(application.companyId)} · Applied {formatDateOnly(application.applicationDate)}
                  {application.source ? ` · ${application.source}` : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusSelect
                  value={application.status}
                  label={`Status for ${application.position}`}
                  disabled={statusBusyId === application.id}
                  onChange={(status) => onStatusChange(application, status)}
                />
                <RowActions
                  application={application}
                  companyLabel={companyName(application.companyId)}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>
    )
  }

  return (
    <>
      {/* Mobile: cards instead of a squeezed table */}
      <ul className="flex flex-col gap-2 sm:hidden">
        {applications.map((application) => (
          <li key={application.id} className="rounded-lg border border-border bg-surface p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Link
                  to={`/applications/${application.id}`}
                  className="block text-sm font-medium text-text hover:text-accent"
                >
                  {application.position}
                </Link>
                <p className="mt-0.5 text-xs text-text-muted">{companyName(application.companyId)}</p>
              </div>
              <Link
                to={`/applications/${application.id}`}
                className="shrink-0 text-xs font-medium text-accent"
              >
                Open
              </Link>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div>
                <dt className="text-text-subtle">Applied</dt>
                <dd className="text-text">{formatDateOnly(application.applicationDate)}</dd>
              </div>
              <div>
                <dt className="text-text-subtle">Source</dt>
                <dd className="text-text">{application.source ?? '—'}</dd>
              </div>
            </dl>
            <div className="mt-3 flex items-center justify-between gap-2">
              <StatusSelect
                value={application.status}
                label={`Status for ${application.position}`}
                disabled={statusBusyId === application.id}
                onChange={(status) => onStatusChange(application, status)}
                className="max-w-none flex-1"
              />
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" onClick={() => onEdit(application)} aria-label={`Edit ${application.position}`}>
                  <Pencil size={14} aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onDelete(application)}
                  aria-label={`Delete ${application.position}`}
                  className="hover:bg-danger-soft hover:text-danger"
                >
                  <Trash2 size={14} aria-hidden="true" />
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {/* Tablet and desktop: table */}
      <div className="hidden overflow-x-auto rounded-lg border border-border bg-surface sm:block">
        <table className="w-full min-w-[720px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-text-subtle">
              <th scope="col" className="px-4 py-2.5 font-medium">Company</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Position</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Applied</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Status</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Source</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Latest activity</th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {applications.map((application) => (
              <tr key={application.id} className="border-b border-border last:border-b-0 hover:bg-surface-muted/60">
                <td className="max-w-44 truncate px-4 py-2.5 font-medium text-text">
                  {companyName(application.companyId)}
                </td>
                <td className="max-w-56 px-4 py-2.5">
                  <Link
                    to={`/applications/${application.id}`}
                    className="block truncate text-text hover:text-accent"
                  >
                    {application.position}
                  </Link>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-text-muted">
                  {formatDateOnly(application.applicationDate)}
                </td>
                <td className="px-4 py-2.5">
                  <StatusSelect
                    value={application.status}
                    label={`Status for ${application.position}`}
                    disabled={statusBusyId === application.id}
                    onChange={(status) => onStatusChange(application, status)}
                  />
                </td>
                <td className="max-w-36 truncate px-4 py-2.5 text-text-muted">
                  {application.source ?? '—'}
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-xs text-text-muted">
                  {formatDateTime(application.updatedAt)}
                </td>
                <td className="px-4 py-2.5">
                  <RowActions
                    application={application}
                    companyLabel={companyName(application.companyId)}
                    onEdit={onEdit}
                    onDelete={onDelete}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
