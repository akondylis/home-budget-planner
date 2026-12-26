import { nextEnabledIndex } from './select-keys'

/**
 * Roving focus for a group with one Tab stop: the index a key moves to, skipping disabled items and wrapping
 * at the ends. `null` when the key is not a roving key (let it through), -1 when nothing is enabled.
 */
export function rovingIndex(key: string, index: number, items: { disabled?: boolean }[]): number | null {
  const n = items.length
  if (key === 'ArrowRight' || key === 'ArrowDown') return nextEnabledIndex(items, index, 1)
  if (key === 'ArrowLeft' || key === 'ArrowUp') return nextEnabledIndex(items, index < 0 ? n : index, -1)
  if (key === 'Home') return nextEnabledIndex(items, -1, 1)
  if (key === 'End') return nextEnabledIndex(items, n, -1)
  return null
}

/** The one item that takes Tab: the current one when enabled, else the first enabled one (-1 when none) */
export function tabStopIndex(items: { disabled?: boolean }[], current: number): number {
  return current >= 0 && current < items.length && !items[current].disabled ? current : nextEnabledIndex(items, -1, 1)
}
