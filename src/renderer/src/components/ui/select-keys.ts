import { normalise } from '../../../../shared/search-normalise'
import type { SelectMenuOption } from './SelectMenu'

type Item = { disabled?: boolean; kind?: string }

/** Section headings and disabled options are never chosen */
export const isChoosable = (o: Item) => !o.disabled && o.kind !== 'heading'

/** Index of the next enabled option from `from` in `step` direction, wrapping; -1 when none is enabled */
export function nextEnabledIndex(options: Item[], from: number, step: 1 | -1): number {
  const n = options.length
  for (let i = 1; i <= n; i++) {
    const index = (((from + step * i) % n) + n) % n
    if (isChoosable(options[index])) return index
  }
  return -1
}

/**
 * Options matching the search query; a heading stays while any option under it matches.
 * Accent-, case- and script-insensitive: "souper" finds "Σούπερ μάρκετ"
 */
export function visibleOptions<T extends string | number>(options: SelectMenuOption<T>[], query: string): SelectMenuOption<T>[] {
  const q = normalise(query)
  if (!q) return options
  const shown: SelectMenuOption<T>[] = []
  let heading: SelectMenuOption<T> | null = null
  for (const o of options) {
    if (o.kind === 'heading') {
      heading = o
      continue
    }
    if (!normalise(o.searchText ?? (typeof o.label === 'string' ? o.label : String(o.value))).includes(q)) continue
    if (heading) shown.push(heading)
    heading = null
    shown.push(o)
  }
  return shown
}

const optionName = <T extends string | number>(o: SelectMenuOption<T>) =>
  typeof o.label === 'string' ? o.label : o.searchText ?? String(o.value)

/** Whether to offer "Create «query»": a query that names no option exactly (accent- and case-insensitive) */
export function showCreate<T extends string | number>(options: SelectMenuOption<T>[], query: string): boolean {
  const q = normalise(query.trim())
  return q !== '' && !options.some(o => o.kind !== 'heading' && normalise(optionName(o)) === q)
}
