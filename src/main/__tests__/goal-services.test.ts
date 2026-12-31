import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../db/prisma', async () => (await import('./test-db')).createTestDb())

import { prisma } from '../db/prisma'
import { resetTestDb } from './test-db'
import { archiveAccount, createAccounts } from '../services/accounts'
import { createCategory } from '../services/categories'
import { createRule, markPaid, setRuleArchived, skipOccurrence } from '../services/recurring'
import { createDebt } from '../services/debts'
import { getBudgetMonth, setPlanned } from '../services/budgets'
import { getOverview } from '../services/overview'
import { getProjection } from '../services/projections'
import { netReport } from '../services/reports'
import { addGoalEntry, createGoal, getGoal, listGoals, removeGoalEntry, setGoalArchived, updateGoal } from '../services/goals'
import type { GoalInput } from '../../shared/goals'
import type { RecurringRuleInput } from '../../shared/recurrence'

const TODAY = '2026-12-20'

async function setup() {
  const [savings, bank, card, voucher] = await createAccounts([
    { name: 'Savings', kind: 'SAVINGS', openingBalanceCents: 100_000, openingDate: '2026-01-01' },
    { name: 'Bank', kind: 'CURRENT', openingBalanceCents: 50_000, openingDate: '2026-01-01' },
    { name: 'Visa', kind: 'CREDIT_CARD', openingBalanceCents: 0, openingDate: '2026-01-01' },
    { name: 'Edenred', kind: 'MEAL_VOUCHER', openingBalanceCents: 0, openingDate: '2026-01-01' },
  ])
  const bills = await createCategory({ name: 'Bills', type: 'BILL' })
  const insurance = await createCategory({ name: 'Insurance', parentId: bills })
  const debts = await createCategory({ name: 'Debts', type: 'DEBT' })
  await createCategory({ name: 'Loans', parentId: debts })
  return { savings, bank, card, voucher, insurance }
}

const target = (accountId: string, over: Partial<GoalInput> = {}): GoalInput => ({
  kind: 'TARGET', name: 'Holidays', accountId, targetCents: 80_000, targetDate: '2027-06-15', ruleId: null, note: null, ...over,
})

const yearly = (categoryId: string, over: Partial<RecurringRuleInput> = {}): RecurringRuleInput => ({
  name: 'Car insurance', amountCents: 48_000, amountVaries: false, categoryId, accountId: null, memberId: null,
  frequency: 'YEAR', interval: 1, anchorDate: '2026-12-10', endsAt: null, matchText: 'INTERAMERICAN', remindDays: null, ...over,
})

const add = (goalId: string, amountCents: number, date = TODAY, over = {}) => addGoalEntry({ goalId, amountCents, date, ...over }, TODAY)
const free = async (id: string) => (await listGoals(TODAY)).accounts.find(a => a.id === id)!

/** A bill goal that already existed in November, with €480 in it */
async function billGoal(accountId: string, ruleId: string) {
  const id = await createGoal(target(accountId, { kind: 'BILL', name: 'Insurance', ruleId }))
  await prisma.goal.update({ where: { id }, data: { createdAt: new Date('2026-11-01T12:00:00Z') } })
  await add(id, 48_000, '2026-11-05')
  return id
}

beforeEach(() => resetTestDb())

describe('money set aside in an account', () => {
  it('should share one account between goals and leave archived ones out of what is set aside', async () => {
    const { savings, card } = await setup()
    const a = await createGoal(target(savings))
    const b = await createGoal(target(savings, { kind: 'ONGOING', name: 'Emergency' }))
    await add(a, 30_000)
    await add(b, 80_000)
    // More than the account holds is allowed: the statement may not be in yet
    expect(await free(savings)).toMatchObject({ balanceCents: 100_000, setAsideCents: 110_000, freeCents: -10_000 })
    await setGoalArchived(b, true)
    expect((await free(savings)).freeCents).toBe(70_000)
    await expect(add(b, 100)).rejects.toThrow('GOAL_NOT_FOUND')
    await setGoalArchived(b, false)
    expect((await free(savings)).freeCents).toBe(-10_000)
    expect((await listGoals(TODAY)).accounts.map(x => x.id)).not.toContain(card)
  })

  it('should drop the fields the kind does not use, and move the money with the goal', async () => {
    const { savings, bank } = await setup()
    const id = await createGoal(target(savings))
    await add(id, 10_000)
    await updateGoal(id, target(bank, { kind: 'ONGOING' }))
    expect(await getGoal(id, TODAY)).toMatchObject({ kind: 'ONGOING', targetCents: null, targetDate: null, month: null, savedCents: 10_000 })
    expect([(await free(savings)).freeCents, (await free(bank)).freeCents]).toEqual([100_000, 40_000])
  })

  it('should refuse to go below zero and write nothing', async () => {
    const { savings } = await setup()
    const id = await createGoal(target(savings))
    await add(id, 10_000)
    await expect(add(id, -10_001)).rejects.toThrow('GOAL_NOT_ENOUGH')
    await add(id, -4_000)
    const added = (await getGoal(id, TODAY)).entries.find(e => e.amountCents > 0)!
    await expect(removeGoalEntry(added.id)).rejects.toThrow('GOAL_NOT_ENOUGH')
    const goal = await getGoal(id, TODAY)
    expect(goal.savedCents).toBe(6_000)
    expect(goal.entries).toHaveLength(2)
    await removeGoalEntry(goal.entries.find(e => e.amountCents < 0)!.id)
    expect((await getGoal(id, TODAY)).savedCents).toBe(10_000)
  })

  it('should refuse a zero amount, a future date and a missing target', async () => {
    const { savings } = await setup()
    const id = await createGoal(target(savings))
    await expect(add(id, 0)).rejects.toThrow('INVALID_AMOUNT')
    await expect(add(id, 100, '2026-12-21')).rejects.toThrow('INVALID_DATE')
    await expect(createGoal(target(savings, { targetCents: null }))).rejects.toThrow('INVALID_INPUT')
    await expect(createGoal(target(savings, { kind: 'BILL' }))).rejects.toThrow('INVALID_INPUT')
  })

  it('should refuse cards and vouchers, but keep a goal whose account was archived', async () => {
    const { savings, card, voucher } = await setup()
    await expect(createGoal(target(card))).rejects.toThrow('GOAL_ACCOUNT_KIND')
    await expect(createGoal(target(voucher))).rejects.toThrow('GOAL_ACCOUNT_KIND')
    const id = await createGoal(target(savings))
    await archiveAccount(savings)
    await updateGoal(id, target(savings, { name: 'Trip' }))
    expect(await getGoal(id, TODAY)).toMatchObject({ name: 'Trip', accountArchived: true })
    await expect(createGoal(target(savings))).rejects.toThrow('ACCOUNT_NOT_FOUND')
  })
})

describe('a goal for a bill', () => {
  it('should offer and accept only bills due less often than monthly', async () => {
    const { savings, insurance } = await setup()
    const year = await createRule(yearly(insurance))
    const monthly = await createRule(yearly(insurance, { name: 'Phone', frequency: 'MONTH' }))
    await createDebt({ name: 'Loan', kind: 'LOAN', principalCents: 100_000, termMonths: 10, startDate: '2027-01-05' })
    const instalments = (await prisma.debt.findFirstOrThrow()).ruleId
    expect((await listGoals(TODAY)).bills).toEqual([{ id: year, name: 'Car insurance', amountCents: 48_000, nextDue: '2027-12-10', carryOver: false }])
    for (const ruleId of [monthly, instalments]) {
      await expect(createGoal(target(savings, { kind: 'BILL', ruleId }))).rejects.toThrow('GOAL_BILL_NOT_ALLOWED')
    }
  })

  it('should follow an unpaid bill, offer its money once when a bank row pays it, then aim at the next', async () => {
    const { savings, bank, insurance } = await setup()
    const ruleId = await createRule(yearly(insurance))
    const id = await billGoal(savings, ruleId)
    expect(await getGoal(id, TODAY)).toMatchObject({ kind: 'BILL', targetCents: 48_000, targetDate: '2026-12-10', status: 'REACHED', billPaid: null })

    // Paid a bit less than expected: that is what is taken out
    await prisma.transaction.create({ data: { accountId: bank, amountCents: -47_000, bookedAt: new Date('2026-12-12T12:00:00Z'), description: 'INTERAMERICAN 123' } })
    const paid = await getGoal(id, TODAY)
    expect(paid).toMatchObject({ targetDate: '2027-12-10', status: 'BILL_PAID', billPaid: { dueDate: '2026-12-10', takeOutCents: 47_000 } })
    expect(paid.month).toMatchObject({ neededCents: 4_000, months: 12 })

    await add(id, -47_000, TODAY, { ruleDueDate: '2026-12-10' })
    expect(await getGoal(id, TODAY)).toMatchObject({ savedCents: 1_000, billPaid: null, status: 'ACTIVE' })
    await expect(add(id, -100, TODAY, { ruleDueDate: '2026-12-10' })).rejects.toThrow('GOAL_BILL_DONE')
    await expect(add(id, -100, TODAY, { ruleDueDate: '2026-12-11' })).rejects.toThrow('INVALID_DATE')
  })

  it('should let a bill marked by hand keep the savings', async () => {
    const { savings, insurance } = await setup()
    const ruleId = await createRule(yearly(insurance))
    const id = await billGoal(savings, ruleId)
    await markPaid({ ruleId, dueDate: '2026-12-10', transactionId: null })
    expect((await getGoal(id, TODAY)).billPaid).toEqual({ dueDate: '2026-12-10', takeOutCents: 48_000 })
    await add(id, 0, TODAY, { ruleDueDate: '2026-12-10' })
    expect(await getGoal(id, TODAY)).toMatchObject({ savedCents: 48_000, billPaid: null, targetDate: '2027-12-10', status: 'REACHED' })
  })

  it('should not ask for money saved after the bill was paid', async () => {
    const { savings, insurance } = await setup()
    const ruleId = await createRule(yearly(insurance))
    const id = await createGoal(target(savings, { kind: 'BILL', ruleId }))
    await prisma.goal.update({ where: { id }, data: { createdAt: new Date('2026-11-01T12:00:00Z') } })
    await markPaid({ ruleId, dueDate: '2026-12-10', transactionId: null })
    await add(id, 5_000)
    expect(await getGoal(id, TODAY)).toMatchObject({ billPaid: null, targetDate: '2027-12-10' })
  })

  it('should move on past a skipped date, and ask for another bill when this one is archived', async () => {
    const { savings, insurance } = await setup()
    const ruleId = await createRule(yearly(insurance))
    const id = await billGoal(savings, ruleId)
    await skipOccurrence({ ruleId, dueDate: '2026-12-10' })
    expect(await getGoal(id, TODAY)).toMatchObject({ billPaid: null, targetDate: '2027-12-10', billEnded: false })
    await setRuleArchived(ruleId, true)
    expect(await getGoal(id, TODAY)).toMatchObject({ kind: 'BILL', billEnded: true, targetCents: null, savedCents: 48_000 })
  })
})

it('should change nothing in the budget, Overview, projections or Money minus debts', async () => {
  const { savings, bank, insurance } = await setup()
  await createRule(yearly(insurance))
  await setPlanned('2026-12', insurance, 4_000)
  await prisma.transaction.create({ data: { accountId: bank, amountCents: -2_000, bookedAt: new Date('2026-12-02T12:00:00Z'), description: 'X', categoryId: insurance } })
  const figures = async () => [
    await getBudgetMonth('2026-12'),
    await getOverview('2026-12'),
    await getProjection(12, TODAY),
    await netReport({ range: { from: '2026-01-01', to: '2026-12-31' } }, TODAY),
  ]
  const before = await figures()
  const id = await createGoal(target(savings))
  await add(id, 30_000)
  await add(id, -5_000)
  expect(await figures()).toEqual(before)
})
