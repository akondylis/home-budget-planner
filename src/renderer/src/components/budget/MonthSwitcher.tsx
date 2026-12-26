import { useTranslation } from 'react-i18next'
import { PeriodSwitcher } from '../ui'
import { monthLabel } from '../../lib/budget-worksheet'
import { monthDate } from '../../lib/budget'

export interface MonthSwitcherProps {
  /** 'yyyy-MM' */
  month: string
  current: string
  onChange: (delta: number) => void
  onToday: () => void
  /** The page also moves with PageUp / PageDown: the buttons say so */
  pageKeys?: boolean
}

/** ‹ October 2026 › */
export function MonthSwitcher({ month, current, onChange, onToday, pageKeys = false }: MonthSwitcherProps) {
  const { t, i18n } = useTranslation()
  return (
    <PeriodSwitcher
      label={monthLabel(monthDate(month), i18n.language)}
      prevLabel={t('budget.prev_month') + (pageKeys ? ' (PageUp)' : '')}
      nextLabel={t('budget.next_month') + (pageKeys ? ' (PageDown)' : '')}
      todayLabel={month !== current ? t('budget.this_month') : null}
      onChange={onChange}
      onToday={onToday}
    />
  )
}

export interface YearSwitcherProps {
  year: number
  current: number
  onChange: (delta: number) => void
  onToday: () => void
  /** The page also moves with PageUp / PageDown: the buttons say so */
  pageKeys?: boolean
}

/** ‹ 2026 › */
export function YearSwitcher({ year, current, onChange, onToday, pageKeys = false }: YearSwitcherProps) {
  const { t } = useTranslation()
  return (
    <PeriodSwitcher
      label={String(year)}
      prevLabel={t('budget.prev_year') + (pageKeys ? ' (PageUp)' : '')}
      nextLabel={t('budget.next_year') + (pageKeys ? ' (PageDown)' : '')}
      todayLabel={year !== current ? t('budget.this_year') : null}
      onChange={onChange}
      onToday={onToday}
    />
  )
}
