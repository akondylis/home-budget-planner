// Saving goals (roadmap #15): money set aside inside an account. Nothing here writes a transaction,
// so budget, reports and projections stay as they are (decided 2026-12-31). What is saved, what a
// bill goal aims at and what is free in an account are computed on read, never stored.

import { z } from 'zod'
import { prisma } from '../db/prisma'
import type { Prisma } from '../../../prisma/generated/client/client'
import { addDays, dateOnlyToDate, dateToDateOnly, isDateOnly, todayDateOnly } from '../../shared/date-only'
import { isOutgoing } from '../../shared/budget'
import { sumMoney } from '../../shared/money'
import { nextDue, occurrencesBetween, type Schedule, type UpcomingBill } from '../../shared/recurrence'
import {
  GOAL_KINDS,
  canHoldGoal,
  compareGoals,
  goalMonth,
  goalStatus,
  isIrregular,
  type GoalDetail,
  type GoalOverview,
  type GoalRow,
} from '../../shared/goals'
import { listAccounts } from './accounts'
import { assertMember } from './members'
import { listOccurrences } from './recurring'

const dateOnly = z.string().refine(isDateOnly)
const text = (max: number) => z.string().trim().max(max).nullish().transform(v => v || null)
const optionalId = z.string().nullish().transform(v => v || null)

const goalInput = z.object({
  kind: z.enum(GOAL_KINDS),
  name: z.string().trim().min(1).max(120),
  accountId: z.string().min(1),
  targetCents: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).nullish().transform(v => v ?? null),
  targetDate: dateOnly.nullish().transform(v => v ?? null),
  ruleId: optionalId,
  note: text(500),
}).refine(g => (g.kind !== 'TARGET' || g.targetCents !== null) && (g.kind !== 'BILL' || g.ruleId !== null))

const entryInput = z.object({
  goalId: z.string().min(1),
  date: dateOnly,
  amountCents: z.number().int().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER),
  ruleDueDate: dateOnly.nullish().transform(v => v ?? null),
  note: text(200),
  createdByMemberId: optionalId,
})

const GOAL_INCLUDE = {
  account: { select: { name: true, archivedAt: true } },
  rule: true,
  entries: { orderBy: [{ date: 'desc' }, { createdAt: 'desc' }] },
} satisfies Prisma.GoalInclude

type FullGoal = Prisma.GoalGetPayload<{ include: typeof GOAL_INCLUDE }>
type Rule = NonNullable<FullGoal['rule']>

function parse<S extends z.ZodTypeAny>(schema: S, input: unknown): z.infer<S> {
  const parsed = schema.safeParse(input)
  if (!parsed.success) throw new Error('INVALID_INPUT')
  return parsed.data
}

const schedule = (r: Rule): Schedule => ({
  frequency: r.frequency,
  interval: r.interval,
  anchorDate: dateToDateOnly(r.anchorDate),
  endsAt: r.endsAt ? dateToDateOnly(r.endsAt) : null,
})

// ── Reading ──────────────────────────────────────────────────────────────────

/** Due dates of the goals' bills since the first goal was made, up to the one after the next (the next may be paid early) */
async function billsOf(goals: FullGoal[], today: string): Promise<{ bills: UpcomingBill[]; paidCents: Map<string, number> }> {
  const withRule = goals.filter(g => g.rule)
  if (withRule.length === 0) return { bills: [], paidCents: new Map() }
  const from = withRule.map(g => dateToDateOnly(g.createdAt)).sort()[0]
  const to = withRule.map(g => {
    const s = schedule(g.rule!)
    const next = nextDue(s, today)
    return next ? nextDue(s, addDays(next, 1)) ?? next : today
  }).sort().at(-1)!
  const bills = await listOccurrences({ from, to }, today, { ruleIds: [...new Set(withRule.map(g => g.ruleId!))] })
  const rowIds = bills.flatMap(b => (b.transactionId ? [b.transactionId] : []))
  const rows = await prisma.transaction.findMany({ where: { id: { in: rowIds } }, select: { id: true, amountCents: true } })
  return { bills, paidCents: new Map(rows.map(r => [r.id, Math.abs(r.amountCents)])) }
}

/** The bill a goal aims at now, and the paid one its money has not been taken out for yet */
function billState(goal: FullGoal, bills: UpcomingBill[], paidCents: Map<string, number>, savedCents: number) {
  const since = dateToDateOnly(goal.createdAt)
  const own = bills.filter(b => b.ruleId === goal.ruleId && b.dueDate >= since)
  const settled = new Set(goal.entries.flatMap(e => (e.ruleDueDate ? [dateToDateOnly(e.ruleDueDate)] : [])))
  // Only money that was there when the bill was paid can have been meant for it
  const savedBy = (day: string) => sumMoney(goal.entries.filter(e => dateToDateOnly(e.date) <= day).map(e => e.amountCents))
  const paid = savedCents <= 0 ? undefined : own.find(b => b.status === 'PAID' && !settled.has(b.dueDate) && savedBy(b.transactionDate ?? b.dueDate) > 0)
  const next = goal.rule!.archivedAt ? undefined : own.find(b => b.status !== 'PAID' && b.status !== 'SKIPPED')
  const cost = paid ? (paid.transactionId ? paidCents.get(paid.transactionId) : undefined) ?? Math.abs(paid.amountCents) : 0
  return {
    next: next ? { dueDate: next.dueDate, amountCents: Math.abs(next.amountCents) } : null,
    paid: paid ? { dueDate: paid.dueDate, takeOutCents: Math.min(cost, savedCents) } : null,
  }
}

function toRow(goal: FullGoal, bills: UpcomingBill[], paidCents: Map<string, number>, today: string): GoalRow {
  const savedCents = sumMoney(goal.entries.map(e => e.amountCents))
  const bill = goal.rule ? billState(goal, bills, paidCents, savedCents) : null
  const targetCents = bill ? bill.next?.amountCents ?? null : goal.targetCents
  const targetDate = bill ? bill.next?.dueDate ?? null : goal.targetDate ? dateToDateOnly(goal.targetDate) : null
  // Paid, so that money is as good as gone: the month's share is for the next due date
  const available = savedCents - (bill?.paid?.takeOutCents ?? 0)
  const thisMonth = goal.entries.filter(e => !e.ruleDueDate && dateToDateOnly(e.date).slice(0, 7) === today.slice(0, 7))
  return {
    id: goal.id,
    kind: goal.rule ? 'BILL' : goal.targetCents !== null ? 'TARGET' : 'ONGOING',
    name: goal.name,
    accountId: goal.accountId,
    accountName: goal.account.name,
    accountArchived: goal.account.archivedAt !== null,
    ruleId: goal.ruleId,
    ruleName: goal.rule?.name ?? null,
    billEnded: bill !== null && bill.next === null,
    targetCents,
    targetDate,
    note: goal.note,
    archived: goal.archivedAt !== null,
    savedCents,
    month: targetCents !== null && targetDate !== null
      ? goalMonth({ targetCents, targetDate, savedCents: available, netThisMonthCents: sumMoney(thisMonth.map(e => e.amountCents)) }, today)
      : null,
    status: goalStatus({ targetCents, targetDate, savedCents, billPaid: !!bill?.paid }, today),
    billPaid: bill?.paid ?? null,
  }
}

/** Every goal (archived too), what is free in each account that can hold one, and the bills a goal can build up for */
export async function listGoals(today: string = todayDateOnly()): Promise<GoalOverview> {
  const [goals, accounts, rules] = await Promise.all([
    prisma.goal.findMany({ include: GOAL_INCLUDE }),
    listAccounts(),
    prisma.recurringRule.findMany({
      where: { archivedAt: null, debt: null },
      include: { category: { select: { type: true, carryOver: true } } },
      orderBy: { name: 'asc' },
    }),
  ])
  const { bills, paidCents } = await billsOf(goals, today)
  const rows = goals.map(g => toRow(g, bills, paidCents, today)).sort(compareGoals)
  return {
    goals: rows,
    accounts: accounts.filter(a => canHoldGoal(a.kind)).map(a => {
      const setAsideCents = sumMoney(rows.filter(g => g.accountId === a.id && !g.archived).map(g => g.savedCents))
      return { id: a.id, name: a.name, currency: a.currency, balanceCents: a.balanceCents, setAsideCents, freeCents: a.balanceCents - setAsideCents }
    }),
    bills: rules.flatMap(r => {
      const next = nextDue(schedule(r), today)
      if (!next || !isOutgoing(r.category.type) || !isIrregular(r.frequency, r.interval)) return []
      return [{ id: r.id, name: r.name, amountCents: r.amountCents, nextDue: next, carryOver: r.category.carryOver }]
    }),
  }
}

/** Throws: 'INVALID_INPUT', 'GOAL_NOT_FOUND' */
export async function getGoal(id: unknown, today: string = todayDateOnly()): Promise<GoalDetail> {
  const goal = await findGoal(id)
  const { bills, paidCents } = await billsOf([goal], today)
  return {
    ...toRow(goal, bills, paidCents, today),
    entries: goal.entries.map(e => ({
      id: e.id,
      date: dateToDateOnly(e.date),
      amountCents: e.amountCents,
      ruleDueDate: e.ruleDueDate ? dateToDateOnly(e.ruleDueDate) : null,
      note: e.note,
    })),
  }
}

async function findGoal(id: unknown): Promise<FullGoal> {
  if (typeof id !== 'string') throw new Error('INVALID_INPUT')
  const goal = await prisma.goal.findUnique({ where: { id }, include: GOAL_INCLUDE })
  if (!goal) throw new Error('GOAL_NOT_FOUND')
  return goal
}

// ── Writing ──────────────────────────────────────────────────────────────────

/**
 * Checks the account and the bill, except ones the goal already has (they may be archived since),
 * and drops what the kind does not use.
 */
async function goalData(input: unknown, stored?: FullGoal) {
  const { kind, ...data } = parse(goalInput, input)
  if (data.accountId !== stored?.accountId) {
    const account = await prisma.account.findUnique({ where: { id: data.accountId }, select: { kind: true, archivedAt: true } })
    if (!account || account.archivedAt) throw new Error('ACCOUNT_NOT_FOUND')
    if (!canHoldGoal(account.kind)) throw new Error('GOAL_ACCOUNT_KIND')
  }
  const ruleId = kind === 'BILL' ? data.ruleId : null
  if (ruleId && ruleId !== stored?.ruleId) {
    const rule = await prisma.recurringRule.findUnique({ where: { id: ruleId }, include: { category: { select: { type: true } }, debt: { select: { id: true } } } })
    if (!rule || rule.archivedAt) throw new Error('RULE_NOT_FOUND')
    if (rule.debt || !isOutgoing(rule.category.type) || !isIrregular(rule.frequency, rule.interval)) throw new Error('GOAL_BILL_NOT_ALLOWED')
  }
  return {
    ...data,
    ruleId,
    targetCents: kind === 'TARGET' ? data.targetCents : null,
    targetDate: kind === 'TARGET' && data.targetDate ? dateOnlyToDate(data.targetDate) : null,
  }
}

/** Throws: 'INVALID_INPUT', 'ACCOUNT_NOT_FOUND', 'GOAL_ACCOUNT_KIND', 'RULE_NOT_FOUND', 'GOAL_BILL_NOT_ALLOWED' */
export async function createGoal(input: unknown): Promise<string> {
  const created = await prisma.goal.create({ data: await goalData(input) })
  return created.id
}

/** Throws: as createGoal, plus 'GOAL_NOT_FOUND' */
export async function updateGoal(id: unknown, input: unknown): Promise<void> {
  const goal = await findGoal(id)
  await prisma.goal.update({ where: { id: goal.id }, data: await goalData(input, goal) })
}

/** An archived goal keeps its entries, but its money counts as free. Throws: 'INVALID_INPUT', 'GOAL_NOT_FOUND' */
export async function setGoalArchived(id: unknown, archived: unknown): Promise<void> {
  if (typeof archived !== 'boolean') throw new Error('INVALID_INPUT')
  const goal = await findGoal(id)
  await prisma.goal.update({ where: { id: goal.id }, data: { archivedAt: archived ? new Date() : null } })
}

/** Throws: 'GOAL_NOT_ENOUGH' when the goal holds less than 0; run inside the transaction of the write, so it is undone */
async function assertNotBelowZero(tx: Prisma.TransactionClient, goalId: string): Promise<void> {
  const sum = await tx.goalEntry.aggregate({ where: { goalId }, _sum: { amountCents: true } })
  if ((sum._sum.amountCents ?? 0) < 0) throw new Error('GOAL_NOT_ENOUGH')
}

/**
 * Adds money (> 0) or takes it out (< 0). With `ruleDueDate` it settles a paid bill, once;
 * 0 then means "paid with other money, keep the savings".
 * Throws: 'INVALID_INPUT', 'INVALID_AMOUNT', 'INVALID_DATE', 'GOAL_NOT_FOUND', 'GOAL_NOT_ENOUGH', 'GOAL_BILL_DONE', 'MEMBER_NOT_FOUND'
 */
export async function addGoalEntry(input: unknown, today: string = todayDateOnly()): Promise<void> {
  const data = parse(entryInput, input)
  if (data.ruleDueDate ? data.amountCents > 0 : data.amountCents === 0) throw new Error('INVALID_AMOUNT')
  if (data.date > today) throw new Error('INVALID_DATE')
  const goal = await findGoal(data.goalId)
  if (goal.archivedAt) throw new Error('GOAL_NOT_FOUND')
  if (data.ruleDueDate && (!goal.rule || occurrencesBetween(schedule(goal.rule), data.ruleDueDate, data.ruleDueDate).length !== 1)) throw new Error('INVALID_DATE')
  if (data.createdByMemberId) await assertMember(data.createdByMemberId)
  const ruleDueDate = data.ruleDueDate ? dateOnlyToDate(data.ruleDueDate) : null
  await prisma.$transaction(async tx => {
    if (ruleDueDate && await tx.goalEntry.count({ where: { goalId: goal.id, ruleDueDate } }) > 0) throw new Error('GOAL_BILL_DONE')
    await tx.goalEntry.create({ data: { ...data, date: dateOnlyToDate(data.date), ruleDueDate } })
    await assertNotBelowZero(tx, goal.id)
  })
}

/** Removes a wrong entry. Throws: 'INVALID_INPUT', 'GOAL_NOT_FOUND' (already gone), 'GOAL_NOT_ENOUGH' (later withdrawals used it) */
export async function removeGoalEntry(id: unknown): Promise<void> {
  if (typeof id !== 'string') throw new Error('INVALID_INPUT')
  await prisma.$transaction(async tx => {
    const entry = await tx.goalEntry.findUnique({ where: { id }, select: { goalId: true } })
    if (!entry) throw new Error('GOAL_NOT_FOUND')
    await tx.goalEntry.delete({ where: { id } })
    await assertNotBelowZero(tx, entry.goalId)
  })
}
