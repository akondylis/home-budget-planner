// Saving goals page helpers: the form draft, its live line and the page's figures.
import { parseMoney, sumMoney } from '../../../shared/money'
import { canHoldGoal, goalMonth, type GoalAccount, type GoalBill, type GoalInput, type GoalKind, type GoalMonth, type GoalRow } from '../../../shared/goals'
import type { AccountSummary } from '../../../shared/ledger'

export interface GoalDraft {
  kind: GoalKind
  name: string
  accountId: string
  /** Money text, as typed */
  target: string
  /** 'yyyy-MM-dd' or '' = no deadline */
  targetDate: string
  ruleId: string
  note: string
}

export type GoalErrors = Partial<Record<'name' | 'accountId' | 'target' | 'ruleId', string>>

/** A new goal sits where goals already are, else in a savings account, else in the first that can hold one */
export function defaultGoalAccount(accounts: AccountSummary[], goals: GoalRow[]): string {
  const open = accounts.filter(a => !a.archived && canHoldGoal(a.kind))
  const used = new Set(goals.filter(g => !g.archived).map(g => g.accountId))
  return (open.find(a => used.has(a.id)) ?? open.find(a => a.kind === 'SAVINGS') ?? open[0])?.id ?? ''
}

export function emptyGoalDraft(accountId: string): GoalDraft {
  return { kind: 'TARGET', name: '', accountId, target: '', targetDate: '', ruleId: '', note: '' }
}

export function draftFromGoal(g: GoalRow, money: (cents: number) => string): GoalDraft {
  const own = g.kind === 'TARGET'
  return {
    kind: g.kind,
    name: g.name,
    // An archived account or a bill that ended is not offered again
    accountId: g.accountArchived ? '' : g.accountId,
    target: own && g.targetCents !== null ? money(g.targetCents) : '',
    targetDate: own ? g.targetDate ?? '' : '',
    ruleId: g.billEnded ? '' : g.ruleId ?? '',
    note: g.note ?? '',
  }
}

export function validateGoalDraft(d: GoalDraft): GoalErrors {
  const errors: GoalErrors = {}
  if (!d.name.trim()) errors.name = 'name_required'
  if (!d.accountId) errors.accountId = 'account_required'
  if (d.kind === 'TARGET' && !((parseMoney(d.target) ?? 0) > 0)) errors.target = 'amount_invalid'
  if (d.kind === 'BILL' && !d.ruleId) errors.ruleId = 'bill_required'
  return errors
}

export function draftToGoalInput(d: GoalDraft): GoalInput {
  return {
    kind: d.kind,
    name: d.name.trim(),
    accountId: d.accountId,
    targetCents: d.kind === 'TARGET' ? parseMoney(d.target) : null,
    targetDate: d.kind === 'TARGET' ? d.targetDate || null : null,
    ruleId: d.kind === 'BILL' ? d.ruleId || null : null,
    note: d.note.trim() || null,
  }
}

/** What the draft asks for each month; null until it has an amount and a date */
export function draftMonth(d: GoalDraft, savedCents: number, bills: GoalBill[], today: string): GoalMonth | null {
  const bill = d.kind === 'BILL' ? bills.find(b => b.id === d.ruleId) : undefined
  const targetCents = d.kind === 'TARGET' ? parseMoney(d.target) : bill?.amountCents ?? null
  const targetDate = d.kind === 'TARGET' ? d.targetDate : bill?.nextDue
  if (!targetCents || targetCents <= 0 || !targetDate) return null
  return goalMonth({ targetCents, targetDate, savedCents, netThisMonthCents: 0 }, today)
}

export interface GoalTotals {
  setAsideCents: number
  /** This month over every goal with a date */
  neededCents: number
  doneCents: number
  leftCents: number
  /** Free in the accounts that hold goals */
  freeCents: number
}

export function goalTotals(goals: GoalRow[], accounts: GoalAccount[]): GoalTotals {
  const active = goals.filter(g => !g.archived)
  const months = active.flatMap(g => (g.month ? [g.month] : []))
  const used = new Set(active.map(g => g.accountId))
  return {
    setAsideCents: sumMoney(active.map(g => g.savedCents)),
    neededCents: sumMoney(months.map(m => m.neededCents)),
    // Money past one goal's share does not make up for another's
    doneCents: sumMoney(months.map(m => m.neededCents - m.leftCents)),
    leftCents: sumMoney(months.map(m => m.leftCents)),
    freeCents: sumMoney(accounts.filter(a => used.has(a.id)).map(a => a.freeCents)),
  }
}

/** Accounts holding less than their goals say */
export const shortAccounts = (accounts: GoalAccount[]): GoalAccount[] => accounts.filter(a => a.setAsideCents > 0 && a.freeCents < 0)

export const goalPercent = (g: Pick<GoalRow, 'savedCents' | 'targetCents'>): number =>
  // Rounded down: 100 % only when it is all there
  g.targetCents ? Math.min(100, Math.floor((g.savedCents / g.targetCents) * 100)) : 0
