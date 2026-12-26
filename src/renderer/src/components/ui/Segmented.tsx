import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { Icon, type IconName } from '../shell/icons'
import { useFieldAria } from './field-context'
import { rovingIndex, tabStopIndex } from './roving'

export interface SegmentedProps<T extends string> {
  label: string
  value: T
  /** A disabled option shows its `title` (the reason) on hover */
  /** `leading` is drawn before the label instead of an icon (e.g. a member's colour dot) */
  options: { value: T; label: string; icon?: IconName; leading?: ReactNode; disabled?: boolean; title?: string }[]
  onChange: (value: T) => void
  /** Lets a longer set (e.g. five colours) wrap onto a second line instead of overflowing */
  wrap?: boolean
}

/** Pill toggle for 2–4 mutually exclusive options: one Tab stop, the arrow keys, Home and End change the choice */
export function Segmented<T extends string>({ label, value, options, onChange, wrap = false }: SegmentedProps<T>) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const { 'aria-describedby': describedBy } = useFieldAria()
  const tabStop = tabStopIndex(options, options.findIndex(o => o.value === value))

  function onKeyDown(e: KeyboardEvent, index: number) {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    const next = rovingIndex(e.key, index, options)
    if (next === null) return
    e.preventDefault()
    if (next < 0) return
    buttons.current[next]?.focus()
    if (options[next].value !== value) onChange(options[next].value)
  }

  return (
    <div role="radiogroup" aria-label={label} aria-describedby={describedBy} className={`${wrap ? 'flex max-w-full flex-wrap' : 'inline-flex'} rounded-lg border border-line bg-surface-2 p-0.5`}>
      {options.map((opt, index) => {
        const selected = opt.value === value
        return (
          <button
            key={opt.value}
            ref={el => { buttons.current[index] = el }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={index === tabStop ? 0 : -1}
            disabled={opt.disabled}
            title={opt.title}
            onClick={() => onChange(opt.value)}
            onKeyDown={e => onKeyDown(e, index)}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors ${
              selected ? 'bg-surface font-medium text-fg shadow-sm' : 'text-fg-muted hover:text-fg disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:text-fg-muted'
            }`}
          >
            {opt.leading ?? (opt.icon && <Icon name={opt.icon} size={16} />)}
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}
