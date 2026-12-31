import { describe, expect, it } from 'vitest'
import { defaultGoalAccount, draftFromGoal, draftMonth, draftToGoalInput, emptyGoalDraft, goalPercent, goalTotals, shortAccounts, validateGoalDraft } from './goals'
import type { GoalAccount, GoalRow } from '../../../shared/goals'
import type { AccountSummary } from '../../../shared/ledger'

const goal = (over: Partial<GoalRow> = {}): GoalRow => ({
  id: 'g', kind: 'TARGET', name: 'Holidays', accountId: 's', accountName: 'Savings', accountArchived: false, ruleId: null, ruleName: null, billEnded: false,
  targetCents: 80_000, targetDate: '2027-06-15', note: null, archived: false, savedCents: 10_000, month: null, status: 'ACTIVE', billPaid: null, ...over,
})
const held = (id: string, balanceCents: number, setAsideCents: number): GoalAccount => ({ id, name: id, currency: 'EUR', balanceCents, setAsideCents, freeCents: balanceCents - setAsideCents })
const account = (id: string, kind: AccountSummary['kind'], archived = false) => ({ id, kind, archived }) as AccountSummary
const bills = [{ id: 'r', name: 'Insurance', amountCents: 48_000, nextDue: '2027-12-10', carryOver: false }]

describe('the goal form', () => {
  it('should start in the account that already holds goals, else in savings, never in a card', () => {
    const accounts = [account('card', 'CREDIT_CARD'), account('bank', 'CURRENT'), account('old', 'SAVINGS', true), account('s', 'SAVINGS')]
    expect(defaultGoalAccount(accounts, [])).toBe('s')
    expect(defaultGoalAccount(accounts, [goal({ accountId: 'bank' })])).toBe('bank')
    expect(defaultGoalAccount([account('card', 'CREDIT_CARD')], [])).toBe('')
  })

  it('should ask only for what the kind needs, and send only that', () => {
    const d = { ...emptyGoalDraft('s'), name: ' Trip ', target: '800', targetDate: '2027-06-15', ruleId: 'r' }
    expect(validateGoalDraft({ ...d, target: '0' })).toEqual({ target: 'amount_invalid' })
    expect(validateGoalDraft({ ...d, kind: 'BILL', ruleId: '', target: '' })).toEqual({ ruleId: 'bill_required' })
    expect(validateGoalDraft({ ...d, kind: 'ONGOING', target: '' })).toEqual({})
    expect(draftToGoalInput(d)).toMatchObject({ name: 'Trip', targetCents: 80_000, ruleId: null })
    expect(draftToGoalInput({ ...d, kind: 'BILL' })).toMatchObject({ targetCents: null, targetDate: null, ruleId: 'r' })
  })

  it('should show the monthly amount of a target or a bill as soon as it is known', () => {
    const d = { ...emptyGoalDraft('s'), target: '800', targetDate: '2027-06-15' }
    expect(draftMonth(d, 0, bills, '2026-12-10')).toMatchObject({ neededCents: 13_400, months: 6 })
    expect(draftMonth({ ...d, targetDate: '' }, 0, bills, '2026-12-10')).toBeNull()
    expect(draftMonth({ ...d, kind: 'BILL', ruleId: 'r' }, 0, bills, '2026-12-10')).toMatchObject({ neededCents: 4_000, months: 12 })
  })

  it('should ask again for an archived account or an ended bill', () => {
    const d = draftFromGoal(goal({ kind: 'BILL', ruleId: 'r', accountArchived: true, billEnded: true, targetCents: null }), String)
    expect(validateGoalDraft(d)).toEqual({ accountId: 'account_required', ruleId: 'bill_required' })
  })
})

describe('the page figures', () => {
  const month = (neededCents: number, addedCents: number) => ({ neededCents, addedCents, leftCents: Math.max(0, neededCents - addedCents), months: 3 })
  it('should leave archived goals out, and not let one goal make up for another', () => {
    const goals = [goal({ month: month(10_000, 30_000) }), goal({ id: 'h', month: month(6_000, 0) }), goal({ id: 'x', archived: true, savedCents: 99_999, month: month(5_000, 0) })]
    expect(goalTotals(goals, [held('s', 50_000, 20_000), held('other', 1_000_000, 0)]))
      .toEqual({ setAsideCents: 20_000, neededCents: 16_000, doneCents: 10_000, leftCents: 6_000, freeCents: 30_000 })
  })

  it('should name the accounts holding less than their goals', () => {
    expect(shortAccounts([held('a', 100, 200), held('b', -50, 0), held('c', 200, 200)]).map(a => a.id)).toEqual(['a'])
  })

  it('should say 100 % only when it is all there', () => {
    expect(goalPercent({ savedCents: 79_999, targetCents: 80_000 })).toBe(99)
    expect(goalPercent({ savedCents: 90_000, targetCents: 80_000 })).toBe(100)
  })
})
