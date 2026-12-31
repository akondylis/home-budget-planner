import { beforeAll, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import i18next from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '../../i18n/en.json'
import { GoalCard } from './GoalCard'
import { setMoneyLanguage } from '../../../../shared/money'
import type { GoalRow } from '../../../../shared/goals'

beforeAll(async () => {
  setMoneyLanguage('en')
  await i18next.use(initReactI18next).init({ resources: { en: { translation: en } }, lng: 'en', interpolation: { escapeValue: false } })
})

const card = (over: Partial<GoalRow>) => renderToStaticMarkup(
  <GoalCard onOpen={vi.fn()} onAdd={vi.fn()} goal={{
    id: 'g', kind: 'TARGET', name: 'Holidays', accountId: 's', accountName: 'Savings', accountArchived: false, ruleId: null, ruleName: null, billEnded: false,
    targetCents: 80_000, targetDate: '2027-06-15', note: null, archived: false, savedCents: 20_000,
    month: { neededCents: 10_000, addedCents: 0, leftCents: 10_000, months: 6 }, status: 'ACTIVE', billPaid: null, ...over,
  }} />,
)

describe('GoalCard', () => {
  it('should show the progress in words, the month and the way to add money', () => {
    const html = card({})
    expect(html).toContain('€200.00 of €800.00 (25%)')
    expect(html).toContain('Add €100.00 this month')
    expect(html).toContain('6 months left')
    expect(html).toContain('Add money to Holidays')
  })

  it('should say when the month is done or the target reached', () => {
    expect(card({ month: { neededCents: 10_000, addedCents: 10_000, leftCents: 0, months: 6 } })).toContain(en.goals.month_done.replace("'", '&#x27;'))
    const reached = card({ savedCents: 80_000, status: 'REACHED' })
    expect(reached).toContain(en.goals.badge.REACHED)
    expect(reached).not.toContain('this month')
  })

  it('should not count months left once the date has passed', () => {
    const late = card({ status: 'DATE_PASSED', month: { neededCents: 60_000, addedCents: 0, leftCents: 60_000, months: 1 } })
    expect(late).toContain(en.goals.badge.DATE_PASSED)
    expect(late).not.toContain('month left')
  })

  it('should have no meter without a target, and no way to add to an archived goal', () => {
    expect(card({ kind: 'ONGOING', targetCents: null, targetDate: null, month: null })).not.toContain('role="meter"')
    expect(card({ archived: true })).not.toContain('Add money to')
  })

  it('should ask for another account or bill before anything else', () => {
    expect(card({ accountArchived: true, status: 'REACHED' })).toContain(en.goals.badge.account)
    expect(card({ kind: 'BILL', billEnded: true })).toContain(en.goals.badge.bill)
  })
})
