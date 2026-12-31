import { useTranslation } from 'react-i18next'
import { Banner, Button, ListCard } from '../ui'
import { LineChart } from '../charts/LineChart'
import { BalanceHeader, BalanceRow } from './BalanceTable'
import { useDebtsStore } from '../../store/debts'
import { chartMonthLabel } from '../../lib/chart-scale'
import { monthLabel } from '../../lib/budget-worksheet'
import { monthDate } from '../../lib/budget'
import { formatDate } from '../../lib/date-format'
import { formatMoney } from '../../../../shared/money'
import type { NetDebtRow, NetFigures, NetReport } from '../../../../shared/reports'

/** Money minus debts: the line at each month end, then what moved it. Debts are negative, so paying one off reads as a gain */
export function NetTab({ report }: { report: NetReport }) {
  const { t, i18n } = useTranslation()
  const end = report.points.at(-1) ?? report.start
  const weOwe = report.debts.filter(d => d.direction === 'WE_OWE')
  const owedToUs = report.debts.filter(d => d.direction === 'OWED_TO_US')
  const began = report.debts.filter(d => d.began)
  const details = (f: NetFigures) => [
    { label: t('reports.net_accounts'), cents: f.accountsCents },
    { label: t('reports.net_we_owe'), cents: 0 - f.weOweCents },
    ...(owedToUs.length > 0 ? [{ label: t('reports.net_owed_to_us'), cents: f.owedToUsCents }] : []),
  ]
  return (
    <>
      {report.debts.length === 0 && (
        <Banner
          tone="info"
          className="mb-4"
          action={<Button size="sm" icon="plus" onClick={() => useDebtsStore.getState().openForm()}>{t('debts.add')}</Button>}
        >
          {t('reports.net_no_debts')}
        </Banner>
      )}
      <ListCard className="mb-4 px-4 py-4">
        <h2 className="mb-2 section-title">{t('reports.net_title')}</h2>
        <LineChart
          points={[
            { label: t('reports.balance_start'), title: t('reports.balance_start_title', { date: formatDate(report.range.from) }), cents: report.start.netCents, details: details(report.start) },
            ...report.points.map((p, i) => ({
              label: chartMonthLabel(p.month, i18n.language),
              title: i === report.points.length - 1 ? formatDate(report.asOf) : t('reports.balance_month_end', { month: monthLabel(monthDate(p.month), i18n.language) }),
              cents: p.netCents,
              details: details(p),
            })),
          ]}
          ariaLabel={t('reports.net_label', { start: formatMoney(report.start.netCents), end: formatMoney(end.netCents) })}
        />
      </ListCard>
      <ListCard>
        <BalanceHeader name={t('reports.net_col_part')} />
        <BalanceRow name={t('reports.net_accounts')} start={report.start.accountsCents} end={end.accountsCents} />
        <DebtRows title={t('reports.net_we_owe')} debts={weOwe} sign={-1} />
        <DebtRows title={t('reports.net_owed_to_us')} debts={owedToUs} sign={1} />
        <BalanceRow name={t('reports.tab_net')} start={report.start.netCents} end={end.netCents} bold />
      </ListCard>
      <div className="mt-2 space-y-1 px-1 text-xs text-fg-muted">
        {began.length > 0 && <p>{t('reports.net_began', { names: began.map(d => d.name).join(', ') })}</p>}
        <p>{t('reports.net_no_property')}</p>
      </div>
    </>
  )
}

function DebtRows({ title, debts, sign }: { title: string; debts: NetDebtRow[]; sign: 1 | -1 }) {
  if (debts.length === 0) return null
  // `0 +` turns the -0 of a cleared debt into 0
  const signed = (cents: number) => 0 + sign * cents
  return (
    <>
      <div className="border-b border-line/60 bg-surface-2 px-3 py-1.5 text-xs font-semibold text-fg-muted">{title}</div>
      {debts.map(d => <BalanceRow key={d.id} name={d.name} start={signed(d.startCents)} end={signed(d.endCents)} />)}
    </>
  )
}
