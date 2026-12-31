import { describe, expect, it } from 'vitest'
import { goalMonth, goalStatus, isIrregular, monthsToSave } from './goals'

const TODAY = '2026-12-10'
const month = (over: Partial<Parameters<typeof goalMonth>[0]> = {}) =>
  goalMonth({ targetCents: 80_000, targetDate: '2027-06-15', savedCents: 0, netThisMonthCents: 0, ...over }, TODAY)

describe('goalMonth', () => {
  it('should split what is missing over the months before the target, rounded up to whole euros', () => {
    expect(month()).toEqual({ neededCents: 13_400, addedCents: 0, leftCents: 13_400, months: 6 })
  })

  it('should keep the share steady while money is added during the month', () => {
    expect(month({ savedCents: 5_000, netThisMonthCents: 5_000 })).toMatchObject({ neededCents: 13_400, addedCents: 5_000, leftCents: 8_400 })
    expect(month({ savedCents: 20_000, netThisMonthCents: 20_000 })).toMatchObject({ neededCents: 13_400, leftCents: 0 })
  })

  it('should ask for more after money was taken out, and not count a corrected mistake twice', () => {
    expect(month({ savedCents: 10_000, netThisMonthCents: -20_000 }).neededCents).toBe(11_700)
    // +€500 typed, €400 of it taken back
    expect(month({ savedCents: 10_000, netThisMonthCents: 10_000 })).toMatchObject({ neededCents: 13_400, addedCents: 10_000 })
  })

  it('should ask for all of it when the target is this month or has passed, never more than is missing', () => {
    expect(month({ targetDate: '2026-12-31', targetCents: 12_050 })).toMatchObject({ neededCents: 12_050, months: 1 })
    expect(month({ targetDate: '2026-10-01', savedCents: 50_000 }).neededCents).toBe(30_000)
  })

  it('should ask for nothing once the target is reached', () => {
    expect(month({ savedCents: 90_000 })).toMatchObject({ neededCents: 0, leftCents: 0 })
    expect(month({ savedCents: 80_000, netThisMonthCents: 80_000 }).leftCents).toBe(0)
  })
})

describe('goalStatus', () => {
  const g = { targetCents: 10_000, targetDate: '2026-12-01', savedCents: 0, billPaid: false }
  it('should put a paid bill first, then reached, then the passed date', () => {
    expect(goalStatus({ ...g, savedCents: 10_000, billPaid: true }, TODAY)).toBe('BILL_PAID')
    expect(goalStatus({ ...g, savedCents: 10_000 }, TODAY)).toBe('REACHED')
    expect(goalStatus(g, TODAY)).toBe('DATE_PASSED')
    expect(goalStatus({ ...g, targetDate: TODAY }, TODAY)).toBe('ACTIVE')
    expect(goalStatus({ ...g, targetCents: null, targetDate: null, savedCents: 5 }, TODAY)).toBe('ACTIVE')
  })
})

it('should count months to save in across years, at least one', () => {
  expect(monthsToSave('2026-12-31', '2027-01-01')).toBe(1)
  expect(monthsToSave('2026-12-31', '2028-02-01')).toBe(14)
  expect(monthsToSave('2026-12-31', '2026-01-01')).toBe(1)
})

it('should build up only for bills due less often than monthly', () => {
  expect([isIrregular('YEAR', 1), isIrregular('MONTH', 3), isIrregular('MONTH', 1), isIrregular('WEEK', 2)]).toEqual([true, true, false, false])
})
