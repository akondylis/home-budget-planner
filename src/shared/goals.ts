// Saving goals: money set aside inside an account for something. Types shared by main and renderer,
// and the pure maths. Amounts are integer cents.
//
// Setting money aside is not spending (decided 2026-12-31): no bank row is made, and the budget,
// reports and projections never see it. The spending counts once, when the thing is paid.

import { roundUpToUnit } from './budget'
import type { AccountKind } from './ledger'
import type { RecurringFrequency } from './recurrence'

/** TARGET = an amount, maybe by a date · BILL = builds up for a bill · ONGOING = no target */
export const GOAL_KINDS = ['TARGET', 'BILL', 'ONGOING'] as const
export type GoalKind = (typeof GOAL_KINDS)[number]

export interface GoalInput {
  kind: GoalKind
  name: string
  accountId: string
  /** TARGET only */
  targetCents: number | null
  /** TARGET only, 'yyyy-MM-dd'; null = no deadline */
  targetDate: string | null
  /** BILL only */
  ruleId: string | null
  note: string | null
}

export interface GoalEntryInput {
  goalId: string
  /** 'yyyy-MM-dd', never after today */
  date: string
  /** Added > 0, taken out < 0; 0 only with ruleDueDate */
  amountCents: number
  /** The bill's due date this was taken out for */
  ruleDueDate?: string | null
  note?: string | null
  createdByMemberId?: string | null
}

export interface GoalEntryRow {
  id: string
  date: string
  amountCents: number
  ruleDueDate: string | null
  note: string | null
}

/** What to put aside this month to be on time */
export interface GoalMonth {
  /** The month's share; it does not move while money is added during the month */
  neededCents: number
  /** Added so far this month */
  addedCents: number
  /** Still to add this month */
  leftCents: number
  /** Months to save in, this one included */
  months: number
}

export type GoalStatus = 'ACTIVE' | 'REACHED' | 'DATE_PASSED' | 'BILL_PAID'

export interface GoalRow {
  id: string
  kind: GoalKind
  name: string
  accountId: string
  accountName: string
  accountArchived: boolean
  ruleId: string | null
  ruleName: string | null
  /** The bill is archived or has no more due dates: another one has to be chosen */
  billEnded: boolean
  /** The user's target, or the bill's amount; null = none */
  targetCents: number | null
  targetDate: string | null
  note: string | null
  archived: boolean
  savedCents: number
  /** null without an amount and a date */
  month: GoalMonth | null
  status: GoalStatus
  /** The bill was paid: what to take out for it */
  billPaid: { dueDate: string; takeOutCents: number } | null
}

export interface GoalDetail extends GoalRow {
  /** Newest first */
  entries: GoalEntryRow[]
}

/** What an account holds and how much of it is set aside by active goals */
export interface GoalAccount {
  id: string
  name: string
  currency: string
  balanceCents: number
  setAsideCents: number
  /** balance − set aside; negative = more is set aside than the account holds */
  freeCents: number
}

/** A bill a goal can build up for */
export interface GoalBill {
  id: string
  name: string
  amountCents: number
  nextDue: string
  /** Its category also builds up money through Carry over in the budget */
  carryOver: boolean
}

export interface GoalOverview {
  goals: GoalRow[]
  /** Open accounts that can hold a goal */
  accounts: GoalAccount[]
  bills: GoalBill[]
}

/** Money for a goal sits in a bank account or in cash; cards are debt and vouchers buy only food */
export const canHoldGoal = (kind: AccountKind): boolean => kind === 'CURRENT' || kind === 'SAVINGS' || kind === 'CASH'

/** Due less often than monthly, so there is something to build up for */
export function isIrregular(frequency: RecurringFrequency, interval: number): boolean {
  if (frequency === 'YEAR') return true
  return frequency === 'MONTH' ? interval > 1 : interval > 4
}

/** Months to save in: this one up to the one before the target's, at least 1 */
export function monthsToSave(today: string, targetDate: string): number {
  const [y, m] = today.split('-').map(Number)
  const [ty, tm] = targetDate.split('-').map(Number)
  return Math.max(1, (ty - y) * 12 + (tm - m))
}

/**
 * This month's share of what was missing when the month began, in whole euros (rounded up).
 * `netThisMonthCents` = added minus taken out this month, so adding money never changes the share.
 */
export function goalMonth(g: { targetCents: number; targetDate: string; savedCents: number; netThisMonthCents: number }, today: string): GoalMonth {
  const months = monthsToSave(today, g.targetDate)
  const addedCents = Math.min(Math.max(0, g.netThisMonthCents), g.savedCents)
  const missing = Math.max(0, g.targetCents - (g.savedCents - addedCents))
  // Never more than what is missing (rounding up €120.50 must not ask for €121)
  const neededCents = Math.min(roundUpToUnit(missing / months), missing)
  return { neededCents, addedCents, leftCents: Math.max(0, neededCents - addedCents), months }
}

export function goalStatus(g: { targetCents: number | null; targetDate: string | null; savedCents: number; billPaid: boolean }, today: string): GoalStatus {
  if (g.billPaid) return 'BILL_PAID'
  if (g.targetCents !== null && g.savedCents >= g.targetCents) return 'REACHED'
  if (g.targetDate !== null && g.targetDate < today) return 'DATE_PASSED'
  return 'ACTIVE'
}

/** Nearest date first, then a target with no date, then ongoing; archived ones last */
export function compareGoals(a: GoalRow, b: GoalRow): number {
  const rank = (g: GoalRow) => (g.archived ? 3 : g.targetDate ? 0 : g.targetCents !== null ? 1 : 2)
  return rank(a) - rank(b) || (a.targetDate ?? '').localeCompare(b.targetDate ?? '') || a.name.localeCompare(b.name)
}
