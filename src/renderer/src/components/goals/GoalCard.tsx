import { useTranslation } from 'react-i18next'
import { Badge, Button, ListCard, Meter, Money, joinMeta } from '../ui'
import { Icon } from '../shell/icons'
import { formatDate } from '../../lib/date-format'
import { goalPercent } from '../../lib/goals'
import { formatMoney } from '../../../../shared/money'
import type { GoalRow } from '../../../../shared/goals'

export interface GoalCardProps {
  goal: GoalRow
  onOpen: () => void
  onAdd: () => void
}

/** One goal: what is saved (large) of its target, this month's share, and the way to add money */
export function GoalCard({ goal, onOpen, onAdd }: GoalCardProps) {
  const { t } = useTranslation()
  const { month, targetCents } = goal
  const progress = targetCents !== null ? t('goals.progress', { saved: formatMoney(goal.savedCents), target: formatMoney(targetCents), percent: goalPercent(goal) }) : null
  const meta = joinMeta([
    goal.accountName,
    goal.kind === 'BILL' && goal.ruleName !== goal.name && t('goals.for_bill', { name: goal.ruleName }),
    goal.targetDate && t('goals.by_date', { date: formatDate(goal.targetDate) }),
    goal.archived && t('goals.archived'),
  ])

  return (
    <ListCard className="flex flex-col">
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full flex-1 flex-col gap-3 px-4 pb-2 pt-3 text-left transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
      >
        <span className="flex w-full items-start gap-3">
          <Icon name={goal.kind === 'BILL' ? 'repeat' : 'piggy-bank'} size={18} className="mt-0.5 shrink-0 text-fg-muted" />
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-fg">{goal.name}</span>
            <span className="block text-xs text-gray-500">{meta}</span>
          </span>
          <span className="text-right">
            <span className="block text-xl font-semibold tabular-nums text-fg"><Money cents={goal.savedCents} /></span>
            <span className="block text-xs text-gray-500">{targetCents !== null ? <>{t('goals.of')} <Money cents={targetCents} /></> : t('goals.set_aside')}</span>
          </span>
        </span>
        {progress && <span className="block w-full"><Meter value={goal.savedCents} max={targetCents!} tone={goal.savedCents >= targetCents! ? 'income' : 'accent'} label={progress} /></span>}
      </button>

      <div className="flex min-h-[3rem] flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 pb-3">
        {/* Beside the button while there is room for a line of text, above it otherwise */}
        <span className="flex min-w-0 flex-1 basis-44 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-fg-muted">
          <GoalBadge goal={goal} />
          {/* A paid bill first asks what to do with its money */}
          {goal.status !== 'REACHED' && goal.status !== 'BILL_PAID' && !goal.archived && (
            month && month.neededCents > 0
              ? month.leftCents > 0
                ? joinMeta([
                    month.addedCents > 0 ? t('goals.month_more', { amount: formatMoney(month.leftCents) }) : t('goals.month_all', { amount: formatMoney(month.leftCents) }),
                    goal.status !== 'DATE_PASSED' && t('goals.months_left', { count: month.months }),
                  ])
                : <span className="flex items-center gap-1"><Icon name="check" size={14} className="text-success-fg" />{t('goals.month_done')}</span>
              : targetCents !== null && goal.savedCents < targetCents
                ? t('goals.to_go', { amount: formatMoney(targetCents - goal.savedCents) })
                : goal.kind === 'ONGOING' && t('goals.ongoing')
          )}
        </span>
        {!goal.archived && <Button size="sm" icon="plus" className="shrink-0" aria-label={t('goals.add_money_to', { name: goal.name })} onClick={onAdd}>{t('goals.add_money')}</Button>}
      </div>
    </ListCard>
  )
}

/** What needs a hand first: a new account or bill, then the goal's own state */
export function GoalBadge({ goal }: { goal: GoalRow }) {
  const { t } = useTranslation()
  if (goal.archived) return null
  if (goal.accountArchived) return <Badge tone="warning" icon="alert-triangle">{t('goals.badge.account')}</Badge>
  if (goal.status === 'BILL_PAID') return <Badge tone="info" icon="check">{t('goals.badge.BILL_PAID')}</Badge>
  if (goal.billEnded) return <Badge tone="warning" icon="alert-triangle">{t('goals.badge.bill')}</Badge>
  if (goal.status === 'REACHED') return <Badge tone="success" icon="check">{t('goals.badge.REACHED')}</Badge>
  if (goal.status === 'DATE_PASSED') return <Badge tone="warning" icon="alert-triangle">{t('goals.badge.DATE_PASSED')}</Badge>
  return null
}
