// What counts as a filter of the transactions log, in one place for the Filters button, its chips
// and the empty states. The month, a date range and an import's rows are the view, not a filter.

import { formatDate } from './date-format'
import type { LogFilter } from '../store/transactions'

type PanelFilter = Pick<LogFilter, 'accountId' | 'categoryType' | 'categoryId' | 'memberId'>

/** Nothing chosen in the Filters panel */
export const NO_PANEL_FILTERS: PanelFilter = { accountId: null, categoryType: null, categoryId: null, memberId: null }

/** The "(n)" on the Filters button */
export const countPanelFilters = (f: PanelFilter): number =>
  (Object.keys(NO_PANEL_FILTERS) as Array<keyof PanelFilter>).filter(key => f[key] !== null).length

/** Rows may be missing from the list because of something the user chose, besides the period */
export const isLogFiltered = (f: LogFilter): boolean =>
  countPanelFilters(f) > 0 || f.uncategorised || f.importBatchId !== null || f.query.trim() !== ''

/** "October 2026" in the app language */
export function monthLabel(month: string, lang: string): string {
  const [y, m] = month.split('-').map(Number)
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'el-GR', { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1))
}

/** "01/01/2026 – 30/10/2026": a range opened from Reports */
export function rangeLabel(range: { from: string; to: string }): string {
  return `${formatDate(range.from)} – ${formatDate(range.to)}`
}
