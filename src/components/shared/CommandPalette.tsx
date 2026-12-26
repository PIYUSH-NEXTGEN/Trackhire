import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Dialog } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { cn } from '@/lib/cn'
import {
  PALETTE_COMMANDS,
  filterCommands,
  type PaletteCommand,
} from '@/components/shared/commands'

export interface CommandPaletteProps {
  open: boolean
  onClose: () => void
}

/**
 * Keyboard-driven command palette. Focus starts in the search box.
 * Arrow keys move the active option, Enter opens it, and Escape closes the dialog.
 */
export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const listId = useId()
  const inputRef = useRef<HTMLInputElement>(null)

  const results = useMemo(() => filterCommands(PALETTE_COMMANDS, query), [query])
  const active = results.length === 0 ? -1 : Math.min(activeIndex, results.length - 1)

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActiveIndex(0)
  }, [open])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  useEffect(() => {
    if (!open) return
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus())
    return () => window.cancelAnimationFrame(frame)
  }, [open])

  function runCommand(command: PaletteCommand) {
    onClose()
    navigate(command.to)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (results.length === 0) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((index) => (Math.min(index, results.length - 1) + 1) % results.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((index) => {
        const current = Math.min(index, results.length - 1)
        return (current - 1 + results.length) % results.length
      })
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const command = results[active]
      if (command) runCommand(command)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Command palette"
      description="Find a page or action. Use the arrow keys and Enter."
      size="md"
    >
      <Input
        ref={inputRef}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Search pages and actions…"
        aria-label="Search commands"
        role="combobox"
        aria-expanded="true"
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-option-${active}` : undefined}
        autoComplete="off"
        spellCheck={false}
      />

      {results.length === 0 ? (
        <p className="mt-4 text-center text-sm text-text-muted">No matching commands.</p>
      ) : (
        <ul
          id={listId}
          role="listbox"
          aria-label="Commands"
          className="mt-2 flex flex-col gap-0.5"
        >
          {results.map((command, index) => {
            const isActive = index === active
            return (
              <li
                key={command.id}
                id={`${listId}-option-${index}`}
                role="option"
                aria-selected={isActive}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => runCommand(command)}
                className={cn(
                  'flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors',
                  isActive ? 'bg-accent-soft text-accent' : 'text-text hover:bg-surface-hover',
                )}
              >
                <command.icon size={15} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{command.label}</span>
                <span className="shrink-0 text-[11px] text-text-subtle">{command.group}</span>
              </li>
            )
          })}
        </ul>
      )}

      <p className="mt-3 text-[11px] text-text-subtle">
        Press Ctrl+K or ⌘K to open this palette. Esc closes it.
      </p>
    </Dialog>
  )
}
