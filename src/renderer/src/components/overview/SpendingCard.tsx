import { useTranslation } from 'react-i18next'
import { Button, ListCard, Meter } from '../ui'
import { meterTone } from '../../lib/budget'
import { formatMoney, sumMoney } from '../../../../shared/money'
import { spendingByCategory, type OverviewMonth } from '../../../../shared/overview'
import type { BudgetCategoryRow } from '../../../../shared/budget'

/** Categories the card names before "and N more" */
const MAX_ROWS = 6

export interface SpendingCardProps {
  data: OverviewMonth
  /** The month's rows of one category */
  onShowCategory: (categoryId: string) => void
  onOpenReports: () => void
  onImport: () => void
}

/** Where the month's money went: the biggest categories, each against its plan (or its share when the month has no plan) */
export function SpendingCard({ data, onShowCategory, onOpenReports, onImport }: SpendingCardProps) {
  const { t } = useTranslation()
  const rows = spendingByCategory(data.budget.groups)
  const total = sumMoney(rows.map(r => r.actualCents))
  const shown = rows.slice(0, MAX_ROWS)
  const rest = rows.slice(MAX_ROWS)

  return (
    <ListCard className="min-w-0">
      <div className="flex min-h-14 items-center gap-3 pl-5 pr-3">
        <h2 className="min-w-0 flex-1 section-title">{t('overview.spending')}</h2>
        {rows.length > 0 && <Button size="sm" variant="ghost" icon="chart" onClick={onOpenReports}>{t('nav.reports')}</Button>}
      </div>
      {rows.length === 0 ? (
        <div className="border-t border-line px-5 py-6">
          <p className="text-sm text-fg-muted">{t(data.spentCents > 0 ? 'overview.spending_unsorted' : 'overview.spending_empty')}</p>
          {data.spentCents === 0 && <Button size="sm" className="mt-3" icon="download" onClick={onImport}>{t('import.command')}</Button>}
        </div>
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {shown.map(row => (
            <li key={row.id}>
              <CategoryLine row={row} planned={data.budget.exists} totalCents={total} onOpen={() => onShowCategory(row.id)} />
            </li>
          ))}
          {rest.length > 0 && (
            <li>
              <button type="button" onClick={onOpenReports} className="flex w-full items-center justify-between gap-3 px-5 py-2.5 text-left text-sm text-accent hover:bg-surface-hover">
                <span>{t('overview.spending_more', { count: rest.length })}</span>
                <span className="tabular-nums">{formatMoney(sumMoney(rest.map(r => r.actualCents)))}</span>
              </button>
            </li>
          )}
        </ul>
      )}
    </ListCard>
  )
}

function CategoryLine({ row, planned, totalCents, onOpen }: { row: BudgetCategoryRow; planned: boolean; totalCents: number; onOpen: () => void }) {
  const { t } = useTranslation()
  const spent = formatMoney(row.actualCents)
  const noPlan = planned && row.availableCents <= 0
  const over = planned && !noPlan && row.leftCents < 0
  const share = t('overview.spending_share', { percent: Math.round((row.actualCents / totalCents) * 100) })
  const context = !planned ? share
    : noPlan ? t('overview.spending_no_plan')
      : over ? t('budget.lts_over', { amount: formatMoney(-row.leftCents) })
        : t('overview.spending_of', { amount: formatMoney(row.availableCents) })

  return (
    <button type="button" onClick={onOpen} title={t('overview.spending_go', { name: row.name })} className="block w-full px-5 py-2.5 text-left hover:bg-surface-hover">
      <span className="flex items-baseline gap-3">
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-fg" title={row.name}>{row.name}</span>
        <span className="shrink-0 text-sm font-semibold tabular-nums text-fg">{spent}</span>
      </span>
      <span className="mt-1.5 flex items-center gap-3">
        {/* No plan, nothing to measure against: the words say it, an empty track would read as "0 spent" */}
        <span className="min-w-0 flex-1">
          {!noPlan && (
            <Meter
              value={row.actualCents}
              max={planned ? row.availableCents : totalCents}
              tone={planned ? meterTone(row.actualCents, row.availableCents) : 'accent'}
              label={`${spent}, ${context}`}
            />
          )}
        </span>
        <span className={over ? 'shrink-0 text-xs text-red-700' : noPlan ? 'shrink-0 text-xs text-amber-700' : 'shrink-0 text-xs text-fg-muted'}>{context}</span>
      </span>
    </button>
  )
}
