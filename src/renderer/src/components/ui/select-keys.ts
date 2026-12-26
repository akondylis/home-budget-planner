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
