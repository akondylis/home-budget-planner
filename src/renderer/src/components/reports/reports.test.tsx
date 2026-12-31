import { beforeAll, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import i18next from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '../../i18n/en.json'
import { ReportSummary } from './ReportSummary'
import { CategoryTab } from './ReportTabs'
import { NetTab } from './NetTab'
import { setMoneyLanguage } from '../../../../shared/money'
import type { BalanceReport, CategoryReport, MemberReport, NetReport, TrendReport } from '../../../../shared/reports'

beforeAll(async () => {
  setMoneyLanguage('en')
  await i18next.use(initReactI18next).init({ resources: { en: { translation: en } }, lng: 'en', interpolation: { escapeValue: false } })
})

const range = { from: '2026-01-01', to: '2026-12-31' }
const compare = { from: '2025-01-01', to: '2025-12-31' }
const category: CategoryReport = {
  range, compare, direction: 'OUT', level: 'CATEGORY', totalCents: 40_000, compareTotalCents: 50_000,
  rows: [
    { id: 'food', name: 'Groceries', groupName: 'Food', cents: 30_000, compareCents: 50_000 },
    { id: null, name: '', groupName: null, cents: 10_000, compareCents: 0 },
  ],
}

/** The words on screen, without the markup */
const text = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')

describe('ReportSummary', () => {
  it('should lead by category with the total, then the change and the largest', () => {
    const out = text(renderToStaticMarkup(<ReportSummary data={{ tab: 'category', report: category }} />))
    expect(out).toMatch(/Spending €400\.00 .*Change .€100\.00 .*20% · €500\.00 in the same period last year .*Largest category Groceries €300\.00 · 75%/)
  })

  it('should say there is nothing to compare with instead of a change', () => {
    const out = text(renderToStaticMarkup(<ReportSummary data={{ tab: 'category', report: { ...category, compareTotalCents: 0 } }} />))
    expect(out).toContain('Nothing to compare with in the same period last year')
    expect(out).not.toContain(en.reports.col_change)
  })

  it('should lead by month with the net, in red words when overspent', () => {
    const report: TrendReport = { range, by: 'MONTH', rows: [{ key: '2026-01', range, inCents: 1_000, outCents: 3_000, netCents: -2_000, count: 2 }] }
    expect(text(renderToStaticMarkup(<ReportSummary data={{ tab: 'trend', report }} />))).toMatch(/Net .€20\.00 overspent Income €10\.00 Spending €30\.00/)
  })

  it('should name the member with the largest share', () => {
    const report: MemberReport = { range, compare: null, totalCents: 1_000, compareTotalCents: null, rows: [{ id: 'household', name: null, colour: null, cents: 1_000, compareCents: null, top: [] }] }
    expect(text(renderToStaticMarkup(<ReportSummary data={{ tab: 'member', report }} />))).toContain(`Largest share ${en.members.household} €10.00 · 100%`)
  })

  it('should lead with the closing balance and keep vouchers apart', () => {
    const report: BalanceReport = { range, startCents: 1_000, points: [{ month: '2026-12', cents: 4_000 }], accounts: [{ id: 'v', name: 'Card', spendable: false, archived: false, startCents: 0, endCents: 9 }] }
    expect(text(renderToStaticMarkup(<ReportSummary data={{ tab: 'balance', report }} />))).toMatch(/At the end €40\.00 .*vouchers apart At the start €10\.00 .*Change \+€30\.00/)
  })
})

describe('Money minus debts', () => {
  const report: NetReport = {
    range, asOf: '2026-02-10', hasAccounts: true, hasVouchers: false,
    start: { accountsCents: 100_000, weOweCents: 0, owedToUsCents: 0, netCents: 100_000 },
    points: [{ month: '2026-02', accountsCents: 90_000, weOweCents: 500_000, owedToUsCents: 0, netCents: -410_000 }],
    debts: [{ id: 'd', name: 'Car loan', direction: 'WE_OWE', startCents: 0, endCents: 500_000, began: true }],
  }

  it('should lead with the net and leave out what nobody owes us, with no alarm below zero', () => {
    const html = renderToStaticMarkup(<ReportSummary data={{ tab: 'net', report }} />)
    expect(text(html)).toMatch(/Money minus debts .€4,100\.00 10\/02\/2026 · .€5,100\.00 in the period In accounts €900\.00 We owe €5,000\.00/)
    expect(text(html)).not.toContain('Owed to us')
    expect(html).not.toContain('red')
  })

  it('should add what is owed to us once there is some', () => {
    const point = { ...report.points[0], owedToUsCents: 10_000, netCents: -400_000 }
    expect(text(renderToStaticMarkup(<ReportSummary data={{ tab: 'net', report: { ...report, points: [point] } }} />))).toContain('Owed to us €100.00')
  })

  it('should list debts as negative, name the ones that began, and say when there are none', () => {
    const out = text(renderToStaticMarkup(<NetTab report={report} />))
    expect(out).toMatch(/Car loan €0\.00 .€5,000\.00 .€5,000\.00/)
    expect(out).toContain('only from then: Car loan.')
    expect(out).not.toContain('No debts in this period')
    expect(out).not.toContain('below zero')
    expect(text(renderToStaticMarkup(<NetTab report={{ ...report, debts: [] }} />))).toContain('No debts in this period')
  })
})

describe('CategoryTab', () => {
  const tab = (report: CategoryReport) => renderToStaticMarkup(<CategoryTab report={report} onOpen={vi.fn()} empty={<p>none</p>} />)

  it('should keep Spending | Income on an empty list, so there is a way back', () => {
    const html = tab({ ...category, direction: 'IN', rows: [], totalCents: 0 })
    expect(html).toContain('<p>none</p>')
    expect(html).toContain(`aria-label="${en.reports.direction_label}"`)
  })

  it('should drop the change column when the compared period is empty', () => {
    expect(text(tab(category))).toContain(en.reports.col_change)
    expect(text(tab({ ...category, compareTotalCents: 0 }))).not.toContain(en.reports.col_change)
  })
})
