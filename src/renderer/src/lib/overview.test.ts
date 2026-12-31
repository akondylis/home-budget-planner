import { describe, expect, it } from 'vitest'
import { attentionList, needsSetupCard, type SetupKey } from './overview'
import { budgetGroup, budgetRow, type BudgetMonth } from '../../../shared/budget'
import type { OverviewMonth } from '../../../shared/overview'

const DONE: Record<SetupKey, boolean> = { members: true, accounts: true, categories: true, budget: true }
const t = (key: string, opts?: Record<string, unknown>) => `${key}${opts?.count !== undefined ? `:${opts.count}` : ''}`

const row = (id: string, plannedCents: number, actualCents: number) =>
  budgetRow({ id, name: id, icon: null, archived: false, carryOver: false, plannedCents, carriedInCents: 0, actualCents, previousActualCents: 0, suggestedCents: 0 })

function month(rows: ReturnType<typeof row>[], over: Partial<BudgetMonth> = {}): OverviewMonth {
  const groups = [budgetGroup({ id: 'g', name: 'g', type: 'EXPENSE', icon: null, categories: rows })]
  return { budget: { exists: true, groups, unplannedCount: 0, unplannedCents: 0, uncategorisedCount: 0, ...over } } as OverviewMonth
}
const ids = (...args: Parameters<typeof attentionList>) => attentionList(...args).map(a => a.id)

describe('attentionList', () => {
  it('should put a broken plan first, then rows outside the sums, then suggestions', () => {
    const data = month([row('food', 100, 200), row('gifts', 0, 300)], { unplannedCount: 1, unplannedCents: 300, uncategorisedCount: 2 })
    expect(ids(data, 3, { ...DONE, categories: false }, t)).toEqual(['over', 'uncategorised', 'unplanned', 'hints', 'setup'])
    expect(attentionList(data, 0, DONE, t)[0].text).toBe('overview.over:1')
  })

  it('should not talk about the plan in a month that has none', () => {
    expect(ids(month([row('food', 0, 200)], { exists: false, unplannedCount: 1, unplannedCents: 200 }), 0, DONE, t)).toEqual([])
  })

  it('should point to the next setup step, and leave the steps to the checklist while it shows', () => {
    const [item] = attentionList(month([]), 0, { ...DONE, categories: false, budget: false }, t)
    expect(item).toMatchObject({ id: 'setup', text: 'overview.setup_left:2', step: 'categories' })
    const first = { ...DONE, accounts: false }
    expect(needsSetupCard(first)).toBe(true)
    expect(ids(month([]), 0, first, t)).toEqual([])
  })
})
