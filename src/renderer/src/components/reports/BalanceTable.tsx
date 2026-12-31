import { useTranslation } from 'react-i18next'
import { LIST_GRID, ListHeader, Money, cx } from '../ui'

// Start · end · change: the table of Balances and of Money minus debts

const COLS = cx(LIST_GRID, 'grid-cols-[minmax(0,1fr)_9rem_9rem_9rem]')

export function BalanceHeader({ name }: { name: string }) {
  const { t } = useTranslation()
  return (
    <ListHeader cols={COLS}>
      <div>{name}</div>
      <div className="text-right">{t('reports.col_start')}</div>
      <div className="text-right">{t('reports.col_end')}</div>
      <div className="text-right">{t('reports.col_change')}</div>
    </ListHeader>
  )
}

export function BalanceRow({ name, archived = false, start, end, bold = false }: { name: string; archived?: boolean; start: number; end: number; bold?: boolean }) {
  const { t } = useTranslation()
  return (
    <div className={cx(COLS, 'min-h-11 border-b border-gray-100 py-1.5 text-sm last:border-b-0', bold && 'bg-surface-2/60 font-semibold')}>
      <div className="flex min-w-0 items-center gap-2">
        <span className="truncate text-fg" title={name}>{name}</span>
        {archived && <span className="text-xs text-gray-500">{t('reports.archived')}</span>}
      </div>
      <div className="text-right"><Money cents={start} /></div>
      <div className="text-right"><Money cents={end} /></div>
      <div className="text-right"><Money cents={end - start} signed /></div>
    </div>
  )
}
