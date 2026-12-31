import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Banner, Button, DateInput, Field, Input, Modal } from '../ui'
import { useGoalsStore, type GoalMoneyRequest } from '../../store/goals'
import { useUiStore } from '../../store/ui'
import { centsToInput } from '../../lib/ledger'
import { ipcErrorMessage } from '../../lib/ipc-errors'
import { todayDateOnly } from '../../../../shared/date-only'
import { formatMoney, parseMoney } from '../../../../shared/money'

export interface GoalMoneyDialogProps {
  request: GoalMoneyRequest
  onClose: () => void
}

/** Money put aside for a goal, or taken out of it; nothing moves at the bank */
export function GoalMoneyDialog({ request: { mode, goal }, onClose }: GoalMoneyDialogProps) {
  const { t } = useTranslation()
  const account = useGoalsStore(s => s.accounts.find(a => a.id === goal.accountId))
  const ids = { amount: useId(), date: useId(), note: useId() }
  const adding = mode === 'add'
  const suggested = adding ? goal.month?.leftCents ?? 0 : 0
  const [amount, setAmount] = useState(suggested > 0 ? centsToInput(suggested) : '')
  const [date, setDate] = useState(todayDateOnly)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<{ amount?: string; date?: string; server?: string }>({})

  const cents = parseMoney(amount) ?? 0
  const overFree = adding && account !== undefined && cents > account.freeCents

  async function confirm() {
    const next = {
      amount: cents <= 0 ? t('goals.errors.amount_invalid') : !adding && cents > goal.savedCents ? t('error.GOAL_NOT_ENOUGH') : undefined,
      date: !date || date > todayDateOnly() ? t('goals.errors.date_future') : undefined,
    }
    setErrors(next)
    if (next.amount || next.date) return
    setSaving(true)
    try {
      await window.api.addGoalEntry({ goalId: goal.id, amountCents: adding ? cents : -cents, date, note, createdByMemberId: useUiStore.getState().currentMemberId })
      await useGoalsStore.getState().changed()
      onClose()
    } catch (err) {
      setErrors({ server: ipcErrorMessage(err, t) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      title={t(adding ? 'goals.money.add_title' : 'goals.money.withdraw_title', { name: goal.name })}
      subtitle={adding
        ? account && t('goals.money.free_in', { account: account.name, amount: formatMoney(account.freeCents, { currency: account.currency }) })
        : t('goals.money.saved', { amount: formatMoney(goal.savedCents) })}
      onClose={onClose}
      closeDisabled={saving}
      size="sm"
      footer={
        <>
          <Button variant="ghost" icon="close" onClick={onClose} disabled={saving}>{t('common.cancel')}</Button>
          <Button variant="primary" icon="check" loading={saving} onClick={() => void confirm()}>{t(adding ? 'goals.add_money' : 'goals.withdraw')}</Button>
        </>
      }
    >
      <div className="space-y-4" onKeyDown={e => { if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); void confirm() } }}>
        <p className="text-sm text-fg-muted">{t(adding ? 'goals.money.add_intro' : 'goals.money.withdraw_intro')}</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('goals.money.amount')} htmlFor={ids.amount} required error={errors.amount} hint={suggested > 0 ? t('goals.money.suggested', { amount: formatMoney(suggested) }) : undefined}>
            <Input id={ids.amount} inputMode="decimal" autoFocus placeholder="0,00" value={amount} onChange={e => setAmount(e.target.value)} onFocus={e => e.target.select()} aria-invalid={!!errors.amount} className="w-full text-right tabular-nums" />
          </Field>
          <Field label={t('goals.money.date')} htmlFor={ids.date} required error={errors.date}>
            <DateInput id={ids.date} value={date} onChange={setDate} invalid={!!errors.date} />
          </Field>
        </div>
        <Field label={t('entry.note')} htmlFor={ids.note}>
          <Input id={ids.note} autoComplete="off" maxLength={200} value={note} onChange={e => setNote(e.target.value)} className="w-full" />
        </Field>
        {overFree && <Banner tone="warning">{t('goals.money.over_free', { account: account.name })}</Banner>}
        {errors.server && <Banner tone="danger">{errors.server}</Banner>}
      </div>
    </Modal>
  )
}
