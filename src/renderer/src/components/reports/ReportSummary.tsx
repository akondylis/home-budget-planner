import { useTranslation } from 'react-i18next'
import { Money, SummaryCard, type SummaryItem } from '../ui'
import { useReportsStore, type ReportData } from '../../store/reports'
import { yearChange } from '../../lib/budget'
import { formatDate } from '../../lib/date-format'
import { formatMoney } from '../../../../shared/money'
import { HOUSEHOLD } from '../../../../shared/members'
import { hasComparison, sharePercent, type CategoryReport, type MemberReport } from '../../../../shared/reports'

/** The report's answer before its list: the total, how it changed, and what weighs most */
export function ReportSummary({ data }: { data: ReportData }) {
  const { t, i18n } = useTranslation()
  const compare = useReportsStore(s => s.compare)
  const period = t(`reports.compare_word_${compare}`)

  /** The total, its change where there is something to compare with, and the largest row */
  function ranked(label: string, report: CategoryReport | MemberReport, top: SummaryItem | null): SummaryItem[] {
    const compared = hasComparison(report)
    const last = report.compareTotalCents ?? 0
    const { deltaCents, percent } = yearChange(report.totalCents, last)
    const percentText = percent === null || percent === 0
      ? null
      : new Intl.NumberFormat(i18n.language === 'en' ? 'en-GB' : 'el-GR', { style: 'percent', signDisplay: 'exceptZero' }).format(percent / 100)
    const items: (SummaryItem | null)[] = [
      {
        label,
        value: <Money cents={report.totalCents} />,
        hint: report.compare && !compared ? t('reports.nothing_to_compare', { period }) : undefined,
      },
      compared ? {
        label: t('reports.col_change'),
        value: deltaCents === 0 ? t('reports.same') : <Money cents={deltaCents} signed />,
        hint: [percentText, t('reports.compared_with', { amount: formatMoney(last), period })].filter(Boolean).join(' · '),
      } : null,
      top,
    ]
    return items.filter(i => i !== null)
  }

  const largest = (label: string, name: string, cents: number, total: number): SummaryItem | null =>
    cents > 0 ? { label, value: name, hint: `${formatMoney(cents)} · ${sharePercent(cents, total)}%` } : null

  switch (data.tab) {
    case 'category': {
      const r = data.report
      const top = r.rows[0]
      return (
        <SummaryCard
          items={ranked(
            t(`reports.direction_${r.direction}`),
            r,
            top ? largest(t(r.level === 'GROUP' ? 'reports.top_group' : 'reports.top_category'), top.id === null ? t('reports.no_category') : top.name, top.cents, r.totalCents) : null,
          )}
        />
      )
    }
    case 'trend': {
      const rows = data.report.rows
      const sum = (pick: (row: (typeof rows)[number]) => number) => rows.reduce((s, row) => s + pick(row), 0)
      const net = sum(row => row.netCents)
      return (
        <SummaryCard
          items={[
            {
              label: t('reports.col_net'),
              value: <span className={net < 0 ? 'text-red-700' : undefined}><Money cents={net} signed /></span>,
              hint: net < 0 ? <span className="text-red-700">{t('reports.overspent')}</span> : undefined,
            },
            { label: t('reports.direction_IN'), value: <Money cents={sum(row => row.inCents)} /> },
            { label: t('reports.direction_OUT'), value: <Money cents={sum(row => row.outCents)} /> },
          ]}
        />
      )
    }
    case 'member': {
      const r = data.report
      const top = r.rows[0]
      return (
        <SummaryCard
          items={ranked(
            t('reports.direction_OUT'),
            r,
            top ? largest(t('reports.top_member'), top.id === HOUSEHOLD ? t('members.household') : (top.name ?? ''), top.cents, r.totalCents) : null,
          )}
        />
      )
    }
    case 'balance': {
      const r = data.report
      const end = r.points.at(-1)?.cents ?? r.startCents
      return (
        <SummaryCard
          items={[
            {
              label: t('reports.at_end'),
              value: <span className={end < 0 ? 'text-red-700' : undefined}><Money cents={end} /></span>,
              hint: [formatDate(r.range.to), r.accounts.some(a => !a.spendable) && t('reports.without_vouchers')].filter(Boolean).join(' · '),
            },
            { label: t('reports.at_start'), value: <Money cents={r.startCents} />, hint: t('reports.balance_start_title', { date: formatDate(r.range.from) }) },
            { label: t('reports.col_change'), value: end === r.startCents ? t('reports.same') : <Money cents={end - r.startCents} signed /> },
          ]}
        />
      )
    }
    case 'net': {
      const r = data.report
      const end = r.points.at(-1) ?? r.start
      const change = end.netCents - r.start.netCents
      const items: SummaryItem[] = [
        {
          label: t('reports.tab_net'),
          // Not red below zero: owing more than you hold is normal with a mortgage
          value: <Money cents={end.netCents} />,
          hint: [formatDate(r.asOf), change === 0 ? t('reports.net_same') : t('reports.net_change', { amount: formatMoney(change, { sign: 'exceptZero' }) })].join(' · '),
        },
        { label: t('reports.net_accounts'), value: <Money cents={end.accountsCents} />, hint: r.hasVouchers ? t('reports.without_vouchers') : undefined },
        { label: t('reports.net_we_owe'), value: <Money cents={end.weOweCents} /> },
      ]
      if (end.owedToUsCents > 0) items.push({ label: t('reports.net_owed_to_us'), value: <Money cents={end.owedToUsCents} /> })
      return <SummaryCard items={items} />
    }
  }
}
