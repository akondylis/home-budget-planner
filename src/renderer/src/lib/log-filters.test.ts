import { describe, expect, it } from 'vitest'
import { countPanelFilters, isLogFiltered, NO_PANEL_FILTERS } from './log-filters'
import { EMPTY_FILTER, type LogFilter } from '../store/transactions'

describe('log filters', () => {
  it('counts only what the Filters panel holds', () => {
    expect(countPanelFilters(EMPTY_FILTER())).toBe(0)
    const both: LogFilter = { ...EMPTY_FILTER(), accountId: 'a', memberId: 'm', uncategorised: true, query: 'x' }
    expect(countPanelFilters(both)).toBe(2)
  })

  it('is filtered by each choice, "For" included, but not by the period', () => {
    expect(isLogFiltered(EMPTY_FILTER())).toBe(false)
    expect(isLogFiltered({ ...EMPTY_FILTER(), month: null })).toBe(false)
    expect(isLogFiltered({ ...EMPTY_FILTER(), query: '  ' })).toBe(false)
    for (const patch of [{ accountId: 'a' }, { categoryType: 'BILL' as const }, { categoryId: 'c' }, { memberId: 'm' }, { uncategorised: true }, { importBatchId: 'b' }, { query: 'x' }])
      expect(isLogFiltered({ ...EMPTY_FILTER(), ...patch }), JSON.stringify(patch)).toBe(true)
  })

  it('clearing the panel leaves the month and the search alone', () => {
    const chosen: LogFilter = { ...EMPTY_FILTER(), month: '2026-03', query: 'x', memberId: 'm' }
    const cleared = { ...chosen, ...NO_PANEL_FILTERS }
    expect(cleared).toMatchObject({ month: '2026-03', query: 'x', memberId: null })
  })
})
