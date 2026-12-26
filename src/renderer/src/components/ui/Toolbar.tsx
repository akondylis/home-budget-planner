import type { ReactNode } from 'react'

export interface ToolbarProps {
  /** Which slice of time is shown, always on the left */
  period?: ReactNode
  /** Filters and search */
  children?: ReactNode
  /** Month · List · Year and the like, always on the right */
  view?: ReactNode
}

/** The one row under the page title: period · filters · view */
export function Toolbar({ period, children, view }: ToolbarProps) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      {period}
      {children}
      {view && <div className="ml-auto">{view}</div>}
    </div>
  )
}
