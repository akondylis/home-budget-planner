import { describe, expect, it } from 'vitest'
import { budgetGroup, budgetRow, yearGroup, yearRow, type BudgetCategoryRow } from '../../../shared/budget'
import type { CategoryType } from '../../../shared/ledger'
import { budgetSections, countOverPlan, isEmptyRow, isEmptyYearRow, isOverPlan, isUnplanned, yearSections, type BudgetSectionsOptions } from './budget-rows'

const row = (id: string, planned = 0, actual = 0, extra: Partial<BudgetCategoryRow> = {}) =>
  budgetRow({
    id, name: id, icon: null, archived: false, carryOver: false,
    plannedCents: planned, carriedInCents: 0, actualCents: actual, previousActualCents: 0, suggestedCents: 0, ...extra,
  })
const group = (id: string, type: CategoryType, categories: BudgetCategoryRow[]) => budgetGroup({ id, name: id, type, icon: null, categories })
const options = (over: Partial<BudgetSectionsOptions> = {}): BudgetSectionsOptions =>
  ({ filter: 'all', kept: new Set(), title: type => type, showEmpty: () => false, ...over })
const ids = (sections: ReturnType<typeof budgetSections>) => sections.flatMap(s => s.groups.flatMap(g => g.rows.map(r => r.id)))

describe('row rules', () => {
  it('should call a row empty only with no plan, money, carry or bills to suggest from', () => {
    expect(isEmptyRow(row('a'))).toBe(true)
    expect(isEmptyRow(row('a', 100))).toBe(false)
    expect(isEmptyRow(row('a', 0, -500))).toBe(false)
    expect(isEmptyRow(row('a', 0, 0, { carriedInCents: 100 }))).toBe(false)
    expect(isEmptyRow(row('a', 0, 0, { suggestedCents: 4000 }))).toBe(false)
  })

  it('should count spending past the plan or with none as over, never income', () => {
    expect(isOverPlan('EXPENSE', row('a', 100, 101))).toBe(true)
    expect(isOverPlan('EXPENSE', row('a', 100, 100))).toBe(false)
    expect(isOverPlan('EXPENSE', row('a', 0, 1))).toBe(true)
    expect(isOverPlan('INCOME', row('a', 100, 200))).toBe(false)
    expect(isUnplanned('EXPENSE', row('a', 0, 1))).toBe(true)
    expect(isUnplanned('EXPENSE', row('a', 0, 1, { carriedInCents: 5 }))).toBe(false)
    expect(countOverPlan([group('x', 'EXPENSE', [row('a', 1, 2), row('b', 2, 1)]), group('y', 'INCOME', [row('c', 1, 2)])])).toBe(1)
  })
})

describe('budgetSections', () => {
  const food = group('Food', 'EXPENSE', [row('groceries', 100, 150), row('snacks'), row('bakery', 50, 20)])
  const home = group('Home', 'EXPENSE', [row('repairs')])
  const income = group('INCOME', 'INCOME', [row('salary', 1000, 1000), row('gifts')])

  it('should put income first and leave out empty rows with their count', () => {
    const sections = budgetSections([food, home, income], options())
    expect(sections.map(s => [s.type, s.emptyCount])).toEqual([['INCOME', 1], ['EXPENSE', 2]])
    expect(ids(sections)).toEqual(['salary', 'groceries', 'bakery'])
  })

  it('should put unfolded empty rows back in their usual order and keep the count', () => {
    const sections = budgetSections([food, home], options({ showEmpty: () => true }))
    expect(ids(sections)).toEqual(['groceries', 'snacks', 'bakery', 'repairs'])
    expect(sections[0].emptyCount).toBe(2)
  })

  it('should keep a row that was just cleared, and not count it as folded', () => {
    const sections = budgetSections([food], options({ kept: new Set(['snacks']) }))
    expect(ids(sections)).toEqual(['groceries', 'snacks', 'bakery'])
    expect(sections[0].emptyCount).toBe(0)
  })

  it('should keep a section whose categories are all empty, so they can be unfolded', () => {
    expect(budgetSections([home], options())).toMatchObject([{ groups: [], emptyCount: 1 }])
  })

  it('should show group headers only for several groups, and name a single one that differs from the title', () => {
    expect(budgetSections([food, home], options())[0]).toMatchObject({ showGroups: true, soleGroupName: null })
    expect(budgetSections([food], options())[0]).toMatchObject({ showGroups: false, soleGroupName: 'Food' })
    expect(budgetSections([income], options())[0]).toMatchObject({ showGroups: false, soleGroupName: null })
  })

  it('should show only what is over, plus rows changed under the filter, and drop other sections', () => {
    expect(ids(budgetSections([food, income], options({ filter: 'over' })))).toEqual(['groceries'])
    expect(ids(budgetSections([food], options({ filter: 'over', kept: new Set(['bakery']) })))).toEqual(['groceries', 'bakery'])
    expect(budgetSections([income], options({ filter: 'over' }))).toEqual([])
  })

  it('should sum the whole section whatever is shown', () => {
    expect(budgetSections([food, home], options({ filter: 'over' }))[0]).toMatchObject({ plannedCents: 150, availableCents: 150, actualCents: 170 })
  })
})

describe('yearSections', () => {
  const months = (at: Record<number, number>) => Array.from({ length: 12 }, (_, i) => at[i] ?? 0)
  const cat = (id: string, planned: Record<number, number> = {}, actual: Record<number, number> = {}, extra = {}) =>
    yearRow({
      id, name: id, icon: null, archived: false, carryOver: false, carries: false, carryInCents: 0, planned: months(planned), actual: months(actual),
      thisYearCents: 0, lastYearCents: 0, lastYearFullCents: 0, suggestedCents: 0, ...extra,
    }, 12)
  const yGroup = (id: string, type: CategoryType, categories: ReturnType<typeof cat>[]) => yearGroup({ id, name: id, type, icon: null, categories })
  const opts = (over: Partial<BudgetSectionsOptions> = {}) => ({ kept: new Set<string>(), title: (type: CategoryType) => type as string, showEmpty: () => false, ...over })
  const food = yGroup('Food', 'EXPENSE', [cat('groceries', { 0: 100, 11: 300 }), cat('snacks')])
  const home = yGroup('Home', 'EXPENSE', [cat('repairs', { 11: 50 })])

  it('should call a row empty only when no month has anything, even when its rows cancel out', () => {
    expect(isEmptyYearRow(cat('a'))).toBe(true)
    expect(isEmptyYearRow(cat('a', {}, { 2: 500, 3: -500 }))).toBe(false)
    expect(isEmptyYearRow(cat('a', {}, {}, { suggestedCents: 1 }))).toBe(false)
    expect(isEmptyYearRow(cat('a', {}, {}, { carryInCents: 1 }))).toBe(false)
  })

  it('should fold empty rows, keep changed ones and unfold on request', () => {
    const shown = (o = {}) => yearSections([food], opts(o))[0].groups.flatMap(g => g.rows.map(r => r.id))
    expect(shown()).toEqual(['groceries'])
    expect(yearSections([food], opts())[0].emptyCount).toBe(1)
    expect(shown({ kept: new Set(['snacks']) })).toEqual(['groceries', 'snacks'])
    expect(shown({ showEmpty: () => true })).toEqual(['groceries', 'snacks'])
  })

  it('should sum the section per month and head groups only when there are several', () => {
    const [both] = yearSections([food, home], opts())
    expect(both.monthsPlannedCents[11]).toBe(350)
    expect(both.plannedCents).toBe(450)
    expect(both.showGroups).toBe(true)
    expect(yearSections([food], opts())[0]).toMatchObject({ showGroups: false, soleGroupName: 'Food' })
  })
})
