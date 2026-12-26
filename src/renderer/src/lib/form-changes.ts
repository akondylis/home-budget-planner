/** Blank text, null and undefined all mean "nothing entered"; spaces around text do not count */
function normalised(value: unknown): unknown {
  if (value === undefined || value === null) return ''
  if (typeof value === 'string') return value.trim()
  if (Array.isArray(value)) return value.map(normalised)
  if (typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, normalised(v)] as const).filter(([, v]) => v !== '').sort(([a], [b]) => (a < b ? -1 : 1)))
  }
  return value
}

/** Whether closing a form would lose something: its values differ from the ones it opened with */
export function hasChanges(initial: unknown, current: unknown): boolean {
  return JSON.stringify(normalised(initial)) !== JSON.stringify(normalised(current))
}
