import { createElement, useState, type ReactNode } from 'react'
import { DiscardDialog } from '../components/ui/DiscardDialog'
import { hasChanges } from '../lib/form-changes'

/** Whether the form differs from how it opened; `rebase` starts over from new values (e.g. after "Add & new") */
export function useFormChanged(values: unknown): { changed: boolean; rebase: (next: unknown) => void } {
  const [initial, setInitial] = useState(() => ({ values }))
  return { changed: hasChanges(initial.values, values), rebase: next => setInitial({ values: next }) }
}

export interface CloseGuard {
  /** For Escape, × and Cancel. A finished save closes the form directly */
  close: () => void
  /** Any other step that would lose the changes */
  run: (action: () => void) => void
  /** Give it to the Modal's `overlay` */
  dialog: ReactNode
}

/** Asks "Discard changes?" before a step that would lose what was entered */
export function useCloseGuard(changed: boolean, onClose: () => void): CloseGuard {
  const [pending, setPending] = useState<{ action: () => void } | null>(null)
  const run = (action: () => void) => (changed ? setPending({ action }) : action())
  return {
    close: () => run(onClose),
    run,
    dialog: pending && createElement(DiscardDialog, {
      onKeep: () => setPending(null),
      onDiscard: () => {
        setPending(null)
        pending.action()
      },
    }),
  }
}
