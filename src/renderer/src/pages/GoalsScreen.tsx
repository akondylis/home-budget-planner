import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Banner, Button, EmptyCard, Money, PageHeader, Spinner, SummaryCard } from '../components/ui'
import { GoalCard } from '../components/goals/GoalCard'
import { useLedgerStore } from '../store/ledger'
import { useGoalsStore } from '../store/goals'
import { goalTotals, shortAccounts } from '../lib/goals'
import { ipcErrorMessage } from '../lib/ipc-errors'
import { formatMoney } from '../../../shared/money'
import type { GoalRow } from '../../../shared/goals'

export interface GoalsScreenProps {
  onGoToAccounts: () => void
}

/** Saving goals: what is set aside, what to add this month, and what is free in the accounts */
export function GoalsScreen({ onGoToAccounts }: GoalsScreenProps) {
  const { t } = useTranslation()
  const revision = useLedgerStore(s => s.revision)
  const { goals, accounts, loaded, error, load, openForm, openDetail, openMoney } = useGoalsStore()
  const [showArchived, setShowArchived] = useState(false)

  // Reloads after every write (a bank row can pay a goal's bill)
  useEffect(() => { void load() }, [load, revision])

  const totals = useMemo(() => goalTotals(goals, accounts), [goals, accounts])
  const active = goals.filter(g => !g.archived)
  const archived = goals.filter(g => g.archived)
  const addButton = <Button variant="primary" icon="plus" onClick={() => openForm()}>{t('goals.add')}</Button>
  const grid = (list: GoalRow[]) => (
    <div className="grid gap-3 md:grid-cols-2">
      {list.map(g => <GoalCard key={g.id} goal={g} onOpen={() => openDetail(g.id)} onAdd={() => openMoney({ mode: 'add', goal: g })} />)}
    </div>
  )

  return (
    <div className="page">
      <PageHeader title={t('nav.goals')} subtitle={t('goals.subtitle')} actions={goals.length > 0 && addButton} />

      {error !== null && error !== undefined && (
        <Banner tone="danger" className="mb-4" action={<Button size="sm" icon="refresh" onClick={() => void load()}>{t('overview.retry')}</Button>}>{ipcErrorMessage(error, t)}</Banner>
      )}

      {!loaded ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : goals.length === 0 ? (
        error ? null : accounts.length === 0 ? (
          <EmptyCard icon="piggy-bank" title={t('goals.empty_title')} body={t('goals.no_accounts')}>
            <Button variant="primary" icon="bank" onClick={onGoToAccounts}>{t('goals.go_to_accounts')}</Button>
          </EmptyCard>
        ) : (
          <EmptyCard icon="piggy-bank" title={t('goals.empty_title')} body={t('goals.empty_body')}>{addButton}</EmptyCard>
        )
      ) : (
        <>
          <SummaryCard
            items={[
              { icon: 'piggy-bank', label: t('goals.set_aside'), value: <Money cents={totals.setAsideCents} />, hint: t('goals.count', { count: active.length }) },
              {
                icon: 'calendar',
                label: t('goals.tile_month'),
                value: <Money cents={totals.leftCents} />,
                hint: totals.neededCents > 0 ? t('goals.month_of', { done: formatMoney(totals.doneCents), needed: formatMoney(totals.neededCents) }) : t('goals.tile_month_none'),
              },
              { icon: 'wallet', label: t('goals.tile_free'), value: <Money cents={totals.freeCents} />, hint: t('goals.tile_free_hint') },
            ]}
          />
          {shortAccounts(accounts).map(a => (
            <Banner key={a.id} tone="warning" className="mb-4">
              {t('goals.short_account', { account: a.name, amount: formatMoney(-a.freeCents, { currency: a.currency }) })}
            </Banner>
          ))}
          <div className="space-y-6">
            {active.length > 0 ? grid(active) : <p className="text-sm text-fg-muted">{t('goals.all_archived')}</p>}
            {archived.length > 0 && (
              <div>
                <Button variant="ghost" size="sm" icon="chevron-down" onClick={() => setShowArchived(s => !s)} aria-expanded={showArchived}>
                  {t('goals.archived_toggle', { count: archived.length })}
                </Button>
                {showArchived && <div className="mt-2">{grid(archived)}</div>}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
