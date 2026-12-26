import type { ReactNode } from 'react'
import { Icon, type IconName } from '../shell/icons'
import { cx } from './cx'

export interface SummaryItem {
  label: string
  /** The figure, e.g. `<Money cents={…} />` */
  value: ReactNode
  icon?: IconName
  /** Muted context under the figure ("€1.092 of €1.440") */
  hint?: ReactNode
  /** Makes the whole cell a link to where its number comes from; `title` says where */
  onOpen?: () => void
  title?: string
}

export interface SummaryCardProps {
  /** The page's answer first: it is drawn largest. Two to four in all */
  items: SummaryItem[]
  className?: string
}

const COLUMNS: Record<number, string> = {
  2: 'md:grid-cols-[1.5fr_1fr]',
  3: 'md:grid-cols-[1.5fr_1fr_1fr]',
  4: 'lg:grid-cols-[1.5fr_1fr_1fr_1fr]',
}

/** One card per page with its headline figures: the first answers the page's question, the rest support it */
export function SummaryCard({ items, className = 'mb-4' }: SummaryCardProps) {
  const wide = items.length === 4
  return (
    <div className={cx('card grid grid-cols-1 divide-y divide-line overflow-hidden', wide ? 'lg:divide-x lg:divide-y-0' : 'md:divide-x md:divide-y-0', COLUMNS[items.length], className)}>
      {items.map((item, index) => {
        const cell = (
          <>
            <span className="flex items-center gap-1.5 text-xs font-medium text-fg-muted">
              {item.icon && <Icon name={item.icon} size={14} className="shrink-0" />}
              <span className="truncate">{item.label}</span>
            </span>
            <span className={cx('mt-1 block text-fg', index === 0 ? 'figure-lead' : 'figure')}>{item.value}</span>
            {item.hint && <span className="mt-1 block text-xs text-gray-500">{item.hint}</span>}
          </>
        )
        return item.onOpen ? (
          <button
            key={item.label}
            type="button"
            title={item.title}
            onClick={item.onOpen}
            className="flex min-w-0 flex-col justify-start px-5 py-4 text-left transition-colors hover:bg-surface-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500/50"
          >
            {cell}
          </button>
        ) : (
          <div key={item.label} className="min-w-0 px-5 py-4">{cell}</div>
        )
      })}
    </div>
  )
}
