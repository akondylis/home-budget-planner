// Overview: which setup steps are left, and what waits for the parents this month.

import { formatMoney } from '../../../shared/money'
import { overBudgetCategories, type OverviewMonth } from '../../../shared/overview'

export const SETUP_KEYS = ['members', 'accounts', 'categories', 'budget'] as const
export type SetupKey = (typeof SETUP_KEYS)[number]

/** Without parents and an account the month has nothing to show: the full checklist takes the main place */
export function needsSetupCard(done: Record<SetupKey, boolean>): boolean {
  return !done.members || !done.accounts
}

/** How many over-budget categories are named before "and N more" */
const NAMED = 2

type Translate = (key: string, opts?: Record<string, unknown>) => string

export interface Attention {
  id: 'over' | 'uncategorised' | 'unplanned' | 'hints' | 'setup'
  text: string
  detail?: string
  /** The setup step that comes next */
  step?: SetupKey
}

/** What waits, most urgent first: the plan broken, rows outside the sums, then suggestions */
export function attentionList(data: OverviewMonth, hintCount: number, done: Record<SetupKey, boolean>, t: Translate): Attention[] {
  const list: Attention[] = []
  const { budget } = data
  const over = budget.exists ? overBudgetCategories(budget.groups) : []
  if (over.length > 0) {
    const named = over.slice(0, NAMED).map(c => t('overview.over_item', { name: c.name, amount: formatMoney(-c.leftCents) })).join(', ')
    const more = over.length > NAMED ? ` ${t('overview.over_more', { count: over.length - NAMED })}` : ''
    list.push({ id: 'over', text: t('overview.over', { count: over.length }), detail: named + more })
  }
  if (budget.uncategorisedCount > 0) {
    list.push({ id: 'uncategorised', text: t('overview.uncategorised', { count: budget.uncategorisedCount }), detail: t('overview.uncategorised_detail') })
  }
  // Without any plan every category would be "unplanned": the summary already asks for a plan
  if (budget.exists && budget.unplannedCount > 0) {
    list.push({ id: 'unplanned', text: t('overview.unplanned', { count: budget.unplannedCount }), detail: t('overview.unplanned_detail', { amount: formatMoney(budget.unplannedCents) }) })
  }
  if (hintCount > 0) list.push({ id: 'hints', text: t('overview.hints', { count: hintCount }), detail: t('overview.hints_detail') })
  const left = SETUP_KEYS.filter(k => !done[k])
  if (left.length > 0 && !needsSetupCard(done)) {
    list.push({ id: 'setup', text: t('overview.setup_left', { count: left.length }), detail: t(`overview.setup.${left[0]}`), step: left[0] })
  }
  return list
}
