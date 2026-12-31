import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ActionMenu, Banner, Button, ConfirmDialog, IconButton, ListCard, Meter, Modal, Money, RowTitle, SectionHeader, Spinner, joinMeta, type ActionMenuItem } from '../ui'
import { useLedgerStore } from '../../store/ledger'
import { useGoalsStore } from '../../store/goals'
import { useUiStore } from '../../store/ui'
import { formatDate } from '../../lib/date-format'
import { goalPercent } from '../../lib/goals'
import { ipcErrorMessage } from '../../lib/ipc-errors'
import { todayDateOnly } from '../../../../shared/date-only'
import { formatMoney } from '../../../../shared/money'
import type { GoalDetail as Detail, GoalEntryRow } from '../../../../shared/goals'

export interface GoalDetailProps {
  id: string
  onClose: () => void
}

/** One goal: how far it is, every amount added or taken out, and what to do next */
export function GoalDetail({ id, onClose }: GoalDetailProps) {
  const { t } = useTranslation()
  const revision = useLedgerStore(s => s.revision)
  const [goal, setGoal] = useState<Detail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [archiving, setArchiving] = useState(false)
  const [removing, setRemoving] = useState<GoalEntryRow | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    window.api.getGoal(id)
      .then(g => { if (live) { setGoal(g); setError(null) } })
      .catch(err => { if (live) setError(ipcErrorMessage(err, t)) })
    return () => { live = false }
  }, [id, revision, t])

  async function run(action: () => Promise<unknown>) {
    setError(null)
    setBusy(true)
    try {
      await action()
      await useGoalsStore.getState().changed()
    } catch (err) {
      setError(ipcErrorMessage(err, t))
    } finally {
      setBusy(false)
      setArchiving(false)
      setRemoving(null)
    }
  }

  if (!goal) {
    return (
      <Modal title={t('goals.loading')} onClose={onClose} size="lg">
        {error ? <Banner tone="danger">{error}</Banner> : <div className="flex justify-center py-12"><Spinner /></div>}
      </Modal>
    )
  }

  const store = useGoalsStore.getState()
  const { month, targetCents, billPaid } = goal
  const edit = () => store.openForm({ mode: 'edit', goal })
  const archive = () => (goal.savedCents > 0 ? setArchiving(true) : void run(() => window.api.setGoalArchived(goal.id, true)))
  /** Settles the paid bill; 0 = it was paid with other money */
  const settle = (cents: number) => void run(() => window.api.addGoalEntry({
    goalId: goal.id, amountCents: 0 - cents, date: todayDateOnly(), ruleDueDate: billPaid!.dueDate, createdByMemberId: useUiStore.getState().currentMemberId,
  }))
  const actions: ActionMenuItem[] = [
    { id: 'edit', label: t('goals.edit'), icon: 'pencil', onSelect: edit },
    goal.archived
      ? { id: 'restore', label: t('goals.restore'), icon: 'undo', onSelect: () => void run(() => window.api.setGoalArchived(goal.id, false)) }
      : { id: 'archive', label: t('goals.archive'), icon: 'archive', onSelect: archive },
  ]
  const entryTitle = (e: GoalEntryRow) =>
    e.ruleDueDate ? t(e.amountCents === 0 ? 'goals.entry.kept' : 'goals.entry.bill', { date: formatDate(e.ruleDueDate) }) : t(e.amountCents > 0 ? 'goals.entry.added' : 'goals.entry.taken')

  return (
    <Modal
      title={goal.name}
      subtitle={joinMeta([t(`goals.kind.${goal.kind}`), goal.accountName, goal.kind === 'BILL' && goal.ruleName !== goal.name && goal.ruleName, goal.archived && t('goals.archived')])}
      onClose={onClose}
      size="lg"
      footer={
        <>
          <ActionMenu label={t('goals.more_for', { name: goal.name })} items={actions} />
          <span className="flex-1" />
          <Button variant="ghost" icon="close" onClick={onClose}>{t('common.close')}</Button>
          {!goal.archived && goal.savedCents > 0 && <Button icon="minus" onClick={() => store.openMoney({ mode: 'withdraw', goal })}>{t('goals.withdraw')}</Button>}
          {!goal.archived && <Button variant="primary" icon="plus" onClick={() => store.openMoney({ mode: 'add', goal })}>{t('goals.add_money')}</Button>}
        </>
      }
    >
      <div className="space-y-5">
        {error && <Banner tone="danger">{error}</Banner>}
        {!goal.archived && billPaid && (
          <Banner
            tone="info"
            title={t('goals.bill_paid_title', { name: goal.ruleName, date: formatDate(billPaid.dueDate) })}
            actions={
              <>
                <Button size="sm" icon="minus" disabled={busy} onClick={() => settle(billPaid.takeOutCents)}>{t('goals.take_out', { amount: formatMoney(billPaid.takeOutCents) })}</Button>
                <Button size="sm" variant="ghost" icon="check" disabled={busy} onClick={() => settle(0)}>{t('goals.keep')}</Button>
              </>
            }
          >
            {t('goals.bill_paid_body')}
          </Banner>
        )}
        {!goal.archived && (goal.accountArchived || goal.billEnded) && (
          <Banner tone="warning" action={<Button size="sm" icon="pencil" onClick={edit}>{t('goals.edit')}</Button>}>
            {t(goal.accountArchived ? 'goals.account_archived' : 'goals.bill_ended')}
          </Banner>
        )}
        {!goal.archived && goal.status === 'REACHED' && goal.kind === 'TARGET' && (
          <Banner tone="success" icon="check-circle">{t('goals.reached_body')}</Banner>
        )}

        <dl className="grid grid-cols-3 gap-3">
          <Figure label={t('goals.set_aside')} value={<Money cents={goal.savedCents} />} hint={targetCents !== null && <>{t('goals.of')} <Money cents={targetCents} /> · {goalPercent(goal)}%</>} />
          <Figure
            label={t('goals.this_month')}
            value={month ? <Money cents={month.leftCents} /> : '—'}
            hint={month ? t('goals.month_of', { done: formatMoney(month.neededCents - month.leftCents), needed: formatMoney(month.neededCents) }) : t('goals.no_month')}
          />
          <Figure
            label={t(goal.kind === 'BILL' ? 'goals.due' : 'goals.target_date')}
            value={goal.targetDate ? formatDate(goal.targetDate) : '—'}
            hint={goal.status === 'DATE_PASSED' ? t('goals.badge.DATE_PASSED') : month ? t('goals.months_left', { count: month.months }) : t('goals.no_date')}
          />
        </dl>
        {targetCents !== null && (
          <Meter value={goal.savedCents} max={targetCents} tone={goal.savedCents >= targetCents ? 'income' : 'accent'}
            label={t('goals.progress', { saved: formatMoney(goal.savedCents), target: formatMoney(targetCents), percent: goalPercent(goal) })} />
        )}

        <section aria-label={t('goals.history')}>
          <SectionHeader title={t('goals.history')} as="h3" />
          {goal.entries.length === 0 ? (
            <p className="text-sm text-fg-muted">{t('goals.history_empty')}</p>
          ) : (
            <ListCard className="max-h-72 divide-y divide-line overflow-y-auto">
              {goal.entries.map(e => (
                <div key={e.id} className="flex items-center gap-3 px-4 py-2">
                  <div className="min-w-0 flex-1"><RowTitle title={entryTitle(e)} meta={[formatDate(e.date), e.note]} /></div>
                  <Money cents={e.amountCents} signed />
                  <IconButton icon="trash" size="sm" label={t('goals.entry.remove')} onClick={() => setRemoving(e)} />
                </div>
              ))}
            </ListCard>
          )}
        </section>

        {goal.note && <p className="whitespace-pre-line text-sm text-fg-muted">{goal.note}</p>}
      </div>

      {archiving && (
        <ConfirmDialog
          title={t('goals.archive_title', { name: goal.name })}
          message={t('goals.archive_message', { amount: formatMoney(goal.savedCents), account: goal.accountName })}
          confirmLabel={t('goals.archive')}
          confirmIcon="archive"
          loading={busy}
          onConfirm={() => void run(() => window.api.setGoalArchived(goal.id, true))}
          onCancel={() => setArchiving(false)}
        />
      )}
      {removing && (
        <ConfirmDialog
          title={t('goals.entry.remove_title')}
          message={t('goals.entry.remove_message', { amount: formatMoney(removing.amountCents, { sign: 'exceptZero' }), date: formatDate(removing.date) })}
          confirmLabel={t('goals.entry.remove')}
          tone="danger"
          loading={busy}
          onConfirm={() => void run(() => window.api.removeGoalEntry(removing.id))}
          onCancel={() => setRemoving(null)}
        />
      )}
    </Modal>
  )
}

function Figure({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="rounded-md bg-surface-2 px-3 py-2">
      <dt className="text-xs font-medium text-fg-muted">{label}</dt>
      <dd className="mt-0.5 text-lg font-semibold tabular-nums text-fg">{value}</dd>
      {hint && <dd className="text-xs text-gray-500">{hint}</dd>}
    </div>
  )
}
