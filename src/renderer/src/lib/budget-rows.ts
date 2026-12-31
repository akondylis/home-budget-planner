// Which rows the month's budget table shows: sections per category type, folded empty categories
// and the "Over the plan" filter. Pure, so the table stays presentational and these are unit-tested.

import { CATEGORY_TYPES, type CategoryType } from '../../../shared/ledger'
import { isOutgoing, type BudgetCategoryRow, type BudgetGroupRow, type YearCategoryRow, type YearGroupRow } from '../../../shared/budget'
import { sumMoney } from '../../../shared/money'

export type BudgetFilter = 'all' | 'over'

/** Key of a section's remembered open/closed state (`ui` store, `collapsedSections`) */
export const budgetSectionId = (type: CategoryType) => `budget-${type}`

/** Spending with nothing planned or carried: flagged in the row and counted in the banner */
export const isUnplanned = (type: CategoryType, c: BudgetCategoryRow) => isOutgoing(type) && c.actualCents > 0 && c.availableCents === 0

/** Spent past what was available, spending with no plan included */
export const isOverPlan = (type: CategoryType, c: BudgetCategoryRow) => isOutgoing(type) && c.leftCents < 0

/** Nothing to read or act on: no plan, no money moved or carried, and no bills to suggest a plan from */
export const isEmptyRow = (c: BudgetCategoryRow) =>
  c.plannedCents === 0 && c.actualCents === 0 && c.carriedInCents === 0 && c.suggestedCents === 0

export function countOverPlan(groups: BudgetGroupRow[]): number {
  return groups.reduce((n, g) => n + g.categories.filter(c => isOverPlan(g.type, c)).length, 0)
}

/** The same over a whole year: no month with a plan or money moved, nothing carried in, no bills to suggest from */
export const isEmptyYearRow = (c: YearCategoryRow) =>
  c.carryInCents === 0 && c.suggestedCents === 0 && c.months.every(m => m.plannedCents === 0 && m.actualCents === 0)

export interface BudgetSection {
  type: CategoryType
  /** Sums of the whole section, folded and filtered categories included */
  plannedCents: number
  availableCents: number
  actualCents: number
  soleGroupName: string | null
  showGroups: boolean
  /** Groups with at least one row to show */
  groups: { group: BudgetGroupRow; rows: BudgetCategoryRow[] }[]
  /** Empty categories, shown or not */
  emptyCount: number
}

export interface BudgetSectionsOptions {
  filter: BudgetFilter
  /** Rows changed since the month or filter was picked: they stay, so a row never vanishes under the cursor */
  kept: ReadonlySet<string>
  /** Section title per type, to tell when its only group has another name */
  title: (type: CategoryType) => string
  /** Whether a section's empty categories are unfolded */
  showEmpty: (type: CategoryType) => boolean
}

/** Several groups each get a sub-header; a single one is only named, when it says more than the section title */
const groupNaming = (own: { name: string }[], title: string) => ({
  showGroups: own.length > 1,
  soleGroupName: own.length === 1 && own[0].name !== title ? own[0].name : null,
})

/** One section per category type (Income first), with the rows to show in their usual order */
export function budgetSections(groups: BudgetGroupRow[], { filter, kept, title, showEmpty }: BudgetSectionsOptions): BudgetSection[] {
  return CATEGORY_TYPES.flatMap(type => {
    const own = groups.filter(g => g.type === type)
    if (own.length === 0) return []
    const isEmpty = (c: BudgetCategoryRow) => isEmptyRow(c) && !kept.has(c.id)
    const visible = (c: BudgetCategoryRow) =>
      filter === 'over' ? isOverPlan(type, c) || kept.has(c.id) : showEmpty(type) || !isEmpty(c)
    const shown = own
      .map(group => ({ group, rows: group.categories.filter(visible) }))
      .filter(g => g.rows.length > 0)
    if (filter === 'over' && shown.length === 0) return []
    return [{
      type,
      plannedCents: sumMoney(own.map(g => g.plannedCents)),
      availableCents: sumMoney(own.map(g => g.availableCents)),
      actualCents: sumMoney(own.map(g => g.actualCents)),
      ...groupNaming(own, title(type)),
      groups: shown,
      emptyCount: own.reduce((n, g) => n + g.categories.filter(isEmpty).length, 0),
    }]
  })
}

export interface YearSection {
  type: CategoryType
  /** Planned over the whole section, January … December */
  monthsPlannedCents: number[]
  plannedCents: number
  actualCents: number
  soleGroupName: string | null
  showGroups: boolean
  groups: { group: YearGroupRow; rows: YearCategoryRow[] }[]
  emptyCount: number
}

/** The year grid's sections: empty categories fold as in the month */
export function yearSections(groups: YearGroupRow[], { kept, title, showEmpty }: Omit<BudgetSectionsOptions, 'filter'>): YearSection[] {
  return CATEGORY_TYPES.flatMap(type => {
    const own = groups.filter(g => g.type === type)
    if (own.length === 0) return []
    const isEmpty = (c: YearCategoryRow) => isEmptyYearRow(c) && !kept.has(c.id)
    return [{
      type,
      monthsPlannedCents: Array.from({ length: 12 }, (_, i) => sumMoney(own.map(g => g.months[i].plannedCents))),
      plannedCents: sumMoney(own.map(g => g.plannedCents)),
      actualCents: sumMoney(own.map(g => g.actualCents)),
      ...groupNaming(own, title(type)),
      groups: own
        .map(group => ({ group, rows: group.categories.filter(c => showEmpty(type) || !isEmpty(c)) }))
        .filter(g => g.rows.length > 0),
      emptyCount: own.reduce((n, g) => n + g.categories.filter(isEmpty).length, 0),
    }]
  })
}
