import type { ReactNode } from 'react'
import { Button } from './Button'
import { IconButton } from './IconButton'

export interface PeriodSwitcherProps {
  /** Name of the group for screen readers, e.g. "Month" */
  groupLabel?: string
  label: string
  prevLabel: string
  nextLabel: string
  onChange: (delta: number) => void
  /** Shown away from today's period */
  todayLabel?: string | null
  onToday?: () => void
  /** No single period is chosen (e.g. all months): nothing to step through */
  disabled?: boolean
  /** Beside the label, e.g. a button that clears a custom range */
  extra?: ReactNode
}

/** ‹ period › with a way back to today's: the only control that moves through months or years */
export function PeriodSwitcher({ groupLabel, label, prevLabel, nextLabel, onChange, todayLabel, onToday, disabled = false, extra }: PeriodSwitcherProps) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label={groupLabel}>
      <IconButton icon="chevron-down" className="rotate-90" label={prevLabel} disabled={disabled} onClick={() => onChange(-1)} />
      <span className="min-w-36 text-center text-sm font-semibold text-fg first-letter:uppercase" aria-live="polite">{label}</span>
      {extra}
      <IconButton icon="chevron-down" className="-rotate-90" label={nextLabel} disabled={disabled} onClick={() => onChange(1)} />
      {todayLabel && onToday && <Button size="sm" variant="ghost" icon="calendar" onClick={onToday}>{todayLabel}</Button>}
    </div>
  )
}
