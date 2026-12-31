import { useEffect, useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Banner, Button, DateInput, Field, Input, Modal, Segmented, Select, Textarea } from '../ui'
import { useLedgerStore } from '../../store/ledger'
import { useGoalsStore, type GoalFormRequest } from '../../store/goals'
import { centsToInput } from '../../lib/ledger'
import { formatDate } from '../../lib/date-format'
import { ipcErrorMessage } from '../../lib/ipc-errors'
import { useCloseGuard, useFormChanged } from '../../hooks/useCloseGuard'
import { defaultGoalAccount, draftFromGoal, draftMonth, draftToGoalInput, emptyGoalDraft, validateGoalDraft, type GoalDraft } from '../../lib/goals'
import { todayDateOnly } from '../../../../shared/date-only'
import { formatMoney } from '../../../../shared/money'
import { GOAL_KINDS, canHoldGoal, type GoalKind } from '../../../../shared/goals'

export interface GoalFormProps {
  request: GoalFormRequest
  onClose: () => void
}

const KIND_ICONS = { TARGET: 'piggy-bank', BILL: 'repeat', ONGOING: 'wallet' } as const

/** Add or edit a goal: what kind first, then only that kind's fields; the monthly amount worked out live */
export function GoalForm({ request, onClose }: GoalFormProps) {
  const { t } = useTranslation()
  const accounts = useLedgerStore(s => s.accounts)
  const { goals, bills, loaded, load } = useGoalsStore()
  const editing = request.mode === 'edit' ? request.goal : null
  const ids = { form: useId(), name: useId(), account: useId(), target: useId(), date: useId(), bill: useId(), note: useId() }
  const [draft, setDraft] = useState<GoalDraft>(() => (editing ? draftFromGoal(editing, centsToInput) : emptyGoalDraft(defaultGoalAccount(accounts, goals))))
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  // Opened from Ctrl+K before the page was ever visited
  useEffect(() => { if (!loaded) void load() }, [loaded, load])

  // The kind and the account start from defaults; only what was typed or picked is worth a question
  const guard = useCloseGuard(useFormChanged(editing ? draft : { ...draft, kind: null, accountId: null }).changed, onClose)
  const errors = submitted ? validateGoalDraft(draft) : {}
  const err = (key?: string) => (key ? t(`goals.errors.${key}`) : undefined)
  const holders = accounts.filter(a => !a.archived && canHoldGoal(a.kind))
  const bill = bills.find(b => b.id === draft.ruleId)
  const month = draftMonth(draft, editing?.savedCents ?? 0, bills, todayDateOnly())

  function update(patch: Partial<GoalDraft>) {
    setDraft(d => ({ ...d, ...patch }))
    setServerError(null)
  }

  function pickBill(ruleId: string) {
    const picked = bills.find(b => b.id === ruleId)
    // The name follows the bill until something else is typed
    const follows = !draft.name.trim() || draft.name === bill?.name
    update({ ruleId, ...(picked && follows ? { name: picked.name } : {}) })
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    if (Object.keys(validateGoalDraft(draft)).length > 0) return
    setSaving(true)
    try {
      const input = draftToGoalInput(draft)
      let id = editing?.id
      if (editing) await window.api.updateGoal(editing.id, input)
      else id = await window.api.createGoal(input)
      await useGoalsStore.getState().changed()
      onClose()
      // After a create, show what was made: the next step is the first money
      if (!editing && id) useGoalsStore.getState().openDetail(id)
    } catch (error) {
      setServerError(ipcErrorMessage(error, t))
    } finally {
      setSaving(false)
    }
  }

  const noBills = loaded && bills.length === 0 && draft.kind !== 'BILL'

  return (
    <Modal
      title={editing ? t('goals.edit_title', { name: editing.name }) : t('goals.add')}
      onClose={guard.close}
      overlay={guard.dialog}
      closeDisabled={saving}
      size="md"
      footer={
        <>
          <Button variant="ghost" icon="close" onClick={guard.close} disabled={saving}>{t('common.cancel')}</Button>
          <Button type="submit" form={ids.form} variant="primary" icon="check" loading={saving}>{editing ? t('goals.save') : t('goals.add_confirm')}</Button>
        </>
      }
    >
      <form id={ids.form} onSubmit={e => void save(e)} className="space-y-4" noValidate>
        <Field label={t('goals.kind_label')} hint={noBills ? t('goals.no_bills') : undefined}>
          <Segmented<GoalKind>
            label={t('goals.kind_label')}
            value={draft.kind}
            onChange={kind => update({ kind })}
            options={GOAL_KINDS.map(k => ({ value: k, label: t(`goals.kind.${k}`), icon: KIND_ICONS[k], ...(k === 'BILL' && noBills ? { disabled: true, title: t('goals.no_bills') } : {}) }))}
          />
        </Field>
        <p className="-mt-2 text-sm text-fg-muted">{t(`goals.kind_hint.${draft.kind}`)}</p>

        {draft.kind === 'BILL' && (
          <Field label={t('goals.bill')} htmlFor={ids.bill} required error={err(errors.ruleId)} hint={bill?.carryOver ? t('goals.carry_over_hint') : undefined}>
            <Select id={ids.bill} value={draft.ruleId} onChange={e => pickBill(e.target.value)} aria-invalid={!!errors.ruleId} className="w-full">
              <option value="">{t('goals.choose_bill')}</option>
              {bills.map(b => <option key={b.id} value={b.id}>{t('goals.bill_option', { name: b.name, amount: formatMoney(b.amountCents), date: formatDate(b.nextDue) })}</option>)}
            </Select>
          </Field>
        )}

        <Field label={t('goals.name')} htmlFor={ids.name} required error={err(errors.name)}>
          <Input id={ids.name} autoFocus autoComplete="off" placeholder={t(`goals.name_placeholder.${draft.kind}`)} value={draft.name} onChange={e => update({ name: e.target.value })} aria-invalid={!!errors.name} className="w-full" />
        </Field>

        {draft.kind === 'TARGET' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('goals.target')} htmlFor={ids.target} required error={err(errors.target)}>
              <Input id={ids.target} inputMode="decimal" autoComplete="off" placeholder="0,00" value={draft.target} onChange={e => update({ target: e.target.value })} aria-invalid={!!errors.target} className="w-full text-right tabular-nums" />
            </Field>
            <Field label={t('goals.target_date')} htmlFor={ids.date} hint={t('goals.target_date_hint')}>
              <DateInput id={ids.date} value={draft.targetDate} onChange={targetDate => update({ targetDate })} />
            </Field>
          </div>
        )}

        {draft.kind !== 'ONGOING' && (
          <p className="rounded-md bg-surface-2 p-3 text-sm font-medium text-fg" aria-live="polite">
            {month
              ? month.neededCents > 0 ? t('goals.preview', { count: month.months, amount: formatMoney(month.neededCents) }) : t('goals.preview_reached')
              : t(draft.kind === 'BILL' ? 'goals.preview_empty_bill' : 'goals.preview_empty')}
          </p>
        )}

        <Field label={t('goals.account')} htmlFor={ids.account} required error={err(errors.accountId)} hint={t(holders.length === 0 ? 'goals.no_accounts' : 'goals.account_hint')}>
          <Select id={ids.account} value={draft.accountId} onChange={e => update({ accountId: e.target.value })} aria-invalid={!!errors.accountId} className="w-full">
            <option value="">{t('goals.choose_account')}</option>
            {holders.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
        </Field>

        <Field label={t('entry.note')} htmlFor={ids.note}>
          <Textarea id={ids.note} rows={2} value={draft.note} onChange={e => update({ note: e.target.value })} className="w-full" />
        </Field>

        {serverError && <Banner tone="danger">{serverError}</Banner>}
      </form>
    </Modal>
  )
}
