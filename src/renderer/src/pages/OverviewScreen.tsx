import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActionMenu, Banner, Button, PageHeader, Spinner } from '../components/ui'
import type { IconName } from '../components/shell/icons'
import { AttentionCard } from '../components/overview/AttentionCard'
import { OverviewTiles } from '../components/overview/OverviewTiles'
import { SetupCard } from '../components/overview/SetupCard'
import { SpendingCard } from '../components/overview/SpendingCard'
import { UpcomingBillsCard } from '../components/overview/UpcomingBillsCard'
import { useLedgerStore } from '../store/ledger'
import { currentMonth } from '../store/transactions'
import { keysOf } from '../lib/command-palette'
import { activeMembers } from '../lib/members'
import { attentionList, needsSetupCard, type Attention, type SetupKey } from '../lib/overview'
import { ipcErrorMessage } from '../lib/ipc-errors'
import { accountTotals, type OverviewMonth } from '../../../shared/overview'
import { addMonths, daysBetween, todayDateOnly } from '../../../shared/date-only'
import type { SubscriptionHint } from '../../../shared/statement-import'
import type { View } from '../types'

const ATTENTION_ICONS: Record<Attention['id'], IconName> = {
  over: 'alert-triangle',
  uncategorised: 'tag',
  unplanned: 'target',
  hints: 'repeat',
  setup: 'flag',
}

export interface OverviewScreenProps {
  onPrintWorksheet: () => void
  onGoTo: (view: View) => void
  /** The log filtered to a month */
  onShowMonth: (month: string) => void
  onShowUncategorised: (month: string) => void
  /** The Budget page on a month */
  onOpenBudget: (month: string) => void
  onManageCategories: () => void
  /** Settings on its Parents section */
  onManageParents: () => void
  /** The log on a month's rows of one category */
  onShowCategory: (month: string, categoryId: string) => void
  onAddTransaction: () => void
  onImport: () => void
}

export function OverviewScreen({ onPrintWorksheet, onGoTo, onShowMonth, onShowUncategorised, onOpenBudget, onManageCategories, onManageParents, onShowCategory, onAddTransaction, onImport }: OverviewScreenProps) {
  const { t, i18n } = useTranslation()
  const month = currentMonth()
  const revision = useLedgerStore(s => s.revision)
  const accounts = useLedgerStore(s => s.accounts)
  const loaded = useLedgerStore(s => s.loaded)
  const dismissedHints = useLedgerStore(s => s.dismissedHints)
  const hasMembers = useLedgerStore(s => activeMembers(s.members).length > 0)
  const totals = useMemo(() => accountTotals(accounts), [accounts])
  const [data, setData] = useState<OverviewMonth | null>(null)
  const [hints, setHints] = useState<SubscriptionHint[]>([])
  const [error, setError] = useState<unknown>(null)
  const [attempt, setAttempt] = useState(0)

  // Reloads after every write (a transaction saved from Ctrl+N, an import…)
  useEffect(() => {
    let live = true
    window.api.getOverview(month)
      .then(next => { if (live) { setData(next); setError(null) } })
      .catch(err => { if (live) setError(err) })
    return () => { live = false }
  }, [month, revision, attempt])

  useEffect(() => {
    let live = true
    window.api.subscriptionHints()
      .then(list => { if (live) setHints(list) })
      .catch(err => console.error('[subscriptions] hints failed:', err))
    return () => { live = false }
  }, [revision])

  const done: Record<SetupKey, boolean> = {
    members: hasMembers,
    accounts: totals.count > 0,
    categories: (data?.ownCategoryCount ?? 0) > 0,
    budget: (data?.budget.exists || data?.budget.previousHasPlan) ?? false,
  }
  const goTo: Record<SetupKey, () => void> = {
    members: onManageParents,
    accounts: () => onGoTo('accounts'),
    categories: onManageCategories,
    budget: () => onOpenBudget(month),
  }
  const setup = loaded && needsSetupCard(done)
  const openHints = hints.filter(h => !dismissedHints.includes(h.key))
  const attention = data ? attentionList(data, openHints.length, done, t) : []
  const open: Record<Attention['id'], () => void> = {
    over: () => onOpenBudget(month),
    uncategorised: () => onShowUncategorised(month),
    unplanned: () => onOpenBudget(month),
    hints: () => onGoTo('recurring'),
    setup: () => {},
  }

  const monthLabel = new Intl.DateTimeFormat(i18n.language === 'en' ? 'en-GB' : 'el-GR', { month: 'long', year: 'numeric' }).format(new Date())
  const daysLeft = daysBetween(todayDateOnly(), `${addMonths(month, 1)}-01`) - 1
  const addKeys = keysOf('addTransaction')?.[0]?.join('+')

  return (
    <div className="page">
      <PageHeader
        title={t('overview.title')}
        subtitle={`${monthLabel} · ${daysLeft > 0 ? t('overview.days_left', { count: daysLeft }) : t('overview.last_day')}`}
        actions={
          <>
            <Button
              variant="primary"
              icon="plus"
              onClick={onAddTransaction}
              disabled={totals.count === 0}
              title={totals.count === 0 ? t('log.no_accounts_title') : addKeys ? t('shortcuts.with_key', { action: t('log.add'), key: addKeys }) : undefined}
            >
              {t('log.add')}
            </Button>
            <ActionMenu
              size="md"
              label={t('overview.more')}
              items={[{ id: 'worksheet', label: t('worksheet.button'), icon: 'printer', onSelect: onPrintWorksheet }]}
            />
          </>
        }
      />

      {error !== null && (
        <Banner tone="warning" className="mb-4" action={<Button size="sm" icon="refresh" onClick={() => setAttempt(a => a + 1)}>{t('overview.retry')}</Button>}>
          {ipcErrorMessage(error, t)}
        </Banner>
      )}

      <OverviewTiles
        data={data}
        totals={totals}
        onShowMonth={() => onShowMonth(month)}
        onOpenBudget={() => onOpenBudget(month)}
        onOpenAccounts={() => onGoTo('accounts')}
      />

      {!data && error === null && <div className="flex justify-center py-12"><Spinner /></div>}

      {data && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          {setup ? (
            <SetupCard done={done} onGo={step => goTo[step]()} />
          ) : (
            <SpendingCard
              data={data}
              onShowCategory={id => onShowCategory(month, id)}
              onOpenReports={() => onGoTo('reports')}
              onImport={onImport}
            />
          )}
          <div className="grid min-w-0 gap-5">
            {(!setup || attention.length > 0) && (
              <AttentionCard
                items={attention.map(a => ({
                  id: a.id,
                  icon: ATTENTION_ICONS[a.id],
                  text: a.text,
                  detail: a.detail,
                  urgent: a.id === 'over' || a.id === 'uncategorised',
                  onOpen: a.step ? goTo[a.step] : open[a.id],
                }))}
              />
            )}
            <UpcomingBillsCard data={data} onOpen={() => onGoTo('recurring')} onOpenCalendar={() => onGoTo('calendar')} />
          </div>
        </div>
      )}
    </div>
  )
}
