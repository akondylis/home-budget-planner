import { beforeAll, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import i18next from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '../../i18n/en.json'
import { AccountCard, type AccountCardProps } from './AccountCard'
import { setMoneyLanguage } from '../../../../shared/money'
import type { AccountKind, AccountSummary } from '../../../../shared/ledger'

beforeAll(async () => {
  setMoneyLanguage('en')
  await i18next.use(initReactI18next).init({ resources: { en: { translation: en } }, lng: 'en', interpolation: { escapeValue: false } })
})

const noop = vi.fn()
const card = (kind: AccountKind, goals?: AccountCardProps['goals']) => renderToStaticMarkup(
  <AccountCard
    account={{ id: 'a', name: 'A', kind, currency: 'EUR', balanceCents: 0, transactionCount: 0, cards: [], importedUntil: null } as unknown as AccountSummary}
    showHolder={false} onAddTransaction={noop} onImport={noop} onHistory={noop} onOpenTransactions={noop} onEdit={noop} goals={goals}
  />,
)

describe('AccountCard', () => {
  it.each(['CASH', 'CURRENT', 'CREDIT_CARD'] as const)('should offer the new transaction first, then the import (%s)', kind => {
    const html = card(kind)
    expect(html.indexOf(en.log.add)).toBeGreaterThan(-1)
    expect(html.indexOf(en.log.add)).toBeLessThan(html.lastIndexOf(en.import.command))
  })

  it('should say what goals set aside and what is free, only when there are any', () => {
    expect(card('SAVINGS')).not.toContain('set aside')
    expect(card('SAVINGS', { setAsideCents: 180_000, freeCents: 120_000, onOpen: noop })).toContain('€1,800.00 set aside · €1,200.00 free')
    expect(card('SAVINGS', { setAsideCents: 180_000, freeCents: -5_000, onOpen: noop })).toContain('€50.00 more than it holds')
  })
})
