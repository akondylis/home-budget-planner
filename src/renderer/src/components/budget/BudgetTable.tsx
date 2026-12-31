import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../shell/icons'
import { ActionMenu, Badge, LIST_GRID, ListCard, ListHeader, Meter, Money, cx } from '../ui'
import { PlannedCell } from './PlannedCell'
import { formatMoney } from '../../../../shared/money'
import { isOutgoing, roundUpToUnit, type BudgetCategoryRow, type BudgetGroupRow, type BudgetMonth } from '../../../../shared/budget'
import type { CategoryType } from '../../../../shared/ledger'
import { meterTone } from '../../lib/budget'
import { budgetSectionId, budgetSections, isUnplanned, type BudgetFilter, type BudgetSection } from '../../lib/budget-rows'
import { useUiStore } from '../../store/ui'

const COLS = cx(LIST_GRID, 'grid-cols-[minmax(0,1fr)_7.5rem_6.5rem_6.5rem_5rem_2rem]')

interface RowProps {
  /** Nothing booked yet: actuals show "—" and meters are hidden */
  future: boolean
  /** Label of last month, for "+€20 from September" */
  previousLabel: string
  onSetPlanned: (categoryId: string, cents: number) => Promise<void>
  onShowTransactions: (categoryId: string) => void
  onSetCarryOver: (categoryId: string, carryOver: boolean) => void
}

export interface BudgetTableProps extends RowProps {
  data: BudgetMonth
  filter: BudgetFilter
  /** Rows changed since the month or filter was picked; they stay in sight whatever they hold */
  kept: ReadonlySet<string>
  /** A blank start: every category is there to fill in, nothing is folded as empty */
  unfoldAll: boolean
}

/** The month in one table: a foldable section per category type (Income first), its sums on the section row */
export function BudgetTable({ data, filter, kept, unfoldAll, ...rows }: BudgetTableProps) {
  const { t } = useTranslation()
  const [emptyShown, setEmptyShown] = useState<ReadonlySet<CategoryType>>(new Set())
  const sections = budgetSections(data.groups, {
    filter,
    kept,
    title: type => t(`categories.type.${type}`),
    showEmpty: type => unfoldAll || emptyShown.has(type),
  })

  function toggleEmpty(type: CategoryType) {
    const next = new Set(emptyShown)
    if (!next.delete(type)) next.add(type)
    setEmptyShown(next)
  }

  return (
    <ListCard>
      <ListHeader cols={COLS}>
        <div>{t('budget.col_category')}</div>
        <div className="text-right">{t('budget.col_planned')}</div>
        <div className="text-right">{t('budget.col_actual')}</div>
        <div className="text-right">{t('budget.col_left')}</div>
        <div><span className="sr-only">{t('budget.col_progress')}</span></div>
        <div />
      </ListHeader>
      {sections.map(section => (
        <SectionRows
          key={section.type}
          section={section}
          filtered={filter === 'over'}
          emptyShown={emptyShown.has(section.type)}
          onToggleEmpty={unfoldAll ? undefined : () => toggleEmpty(section.type)}
          {...rows}
        />
      ))}
    </ListCard>
  )
}

function SectionRows({ section, filtered, emptyShown, onToggleEmpty, ...rows }: {
  section: BudgetSection
  /** "Over the plan": the section stays open and leaves out its sums, which cover rows not on screen */
  filtered: boolean
  emptyShown: boolean
  /** Left out when there is nothing to fold */
  onToggleEmpty?: () => void
} & RowProps) {
  const { t } = useTranslation()
  const { type, groups, emptyCount } = section
  const id = budgetSectionId(type)
  const stored = useUiStore(s => s.collapsedSections.includes(id))
  const toggle = useUiStore(s => s.toggleSection)
  const bodyId = useId()
  const collapsed = stored && !filtered
  const title = t(`categories.type.${type}`)
  const name = (
    <>
      <span className="section-title">{title}</span>
      {section.soleGroupName && <span className="truncate text-xs font-normal text-fg-muted" title={section.soleGroupName}>{section.soleGroupName}</span>}
    </>
  )

  return (
    <section aria-label={title} className="border-b border-line last:border-b-0">
      <div className={cx(COLS, 'h-12', !collapsed && 'border-b border-line/60')}>
        <h2 className="flex min-w-0">
          {filtered ? <span className="flex min-w-0 items-baseline gap-2">{name}</span> : (
            <button
              type="button"
              aria-expanded={!collapsed}
              aria-controls={collapsed ? undefined : bodyId}
              title={t(collapsed ? 'ui.expand' : 'ui.collapse')}
              onClick={() => toggle(id)}
              className="-mx-1 flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50"
            >
              <Icon name="chevron-down" size={16} className={cx('shrink-0 text-fg-muted transition-transform', collapsed && '-rotate-90')} />
              <span className="flex min-w-0 items-baseline gap-2">{name}</span>
            </button>
          )}
        </h2>
        {!filtered && <SumCells {...section} future={rows.future} className="text-sm font-semibold" />}
      </div>
      {!collapsed && (
        <div id={bodyId}>
          {groups.map(({ group, rows: categories }) => (
            <div key={group.id} role="group" aria-label={group.name}>
              {section.showGroups && (
                <div className={cx(COLS, 'h-9 border-b border-line/60 bg-surface-2 text-xs font-semibold text-fg-muted')}>
                  <div className="truncate" title={group.name}>{group.name}</div>
                  {!filtered && <SumCells {...group} future={rows.future} />}
                </div>
              )}
              {categories.map(c => <CategoryRow key={c.id} type={type} row={c} {...rows} />)}
            </div>
          ))}
          {!filtered && onToggleEmpty && emptyCount > 0 && (
            <button
              type="button"
              aria-expanded={emptyShown}
              onClick={onToggleEmpty}
              className="flex h-10 w-full items-center gap-2 px-3 text-left text-xs text-fg-muted hover:bg-surface-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500/50"
            >
              <Icon name="chevron-down" size={14} className={cx('shrink-0 transition-transform', !emptyShown && '-rotate-90')} />
              {t(emptyShown ? 'budget.empty_hide' : 'budget.empty_show', { count: emptyCount })}
            </button>
          )}
        </div>
      )}
    </section>
  )
}

/** Planned · Actual · Left of a section or a group */
function SumCells({ type, availableCents, actualCents, future, className }: Pick<BudgetGroupRow, 'type' | 'availableCents' | 'actualCents'> & { future: boolean; className?: string }) {
  return (
    <>
      <div className={cx('text-right', className)}><Money cents={availableCents} /></div>
      <div className={cx('text-right', className)}>{future ? '—' : <Money cents={actualCents} />}</div>
      <LeftCell income={!isOutgoing(type)} plannedCents={availableCents} leftCents={availableCents - actualCents} future={future} className={className} />
    </>
  )
}

/** What is left, red with a warning icon when over; for income what is still to come, a check once it is all in */
function LeftCell({ income, plannedCents, leftCents, future, className }: { income: boolean; plannedCents: number; leftCents: number; future: boolean; className?: string }) {
  const { t } = useTranslation()
  if (future) return <div />
  if (income) {
    const label = t(leftCents > 0 ? 'budget.col_to_come' : 'budget.all_received')
    return (
      <div className={cx('text-right', className)} title={leftCents > 0 || plannedCents > 0 ? label : undefined}>
        {leftCents > 0 ? <Money cents={leftCents} /> : plannedCents > 0 && <Icon name="check" size={14} className="ml-auto text-success-fg" />}
        {(leftCents > 0 || plannedCents > 0) && <span className="sr-only">{label}</span>}
      </div>
    )
  }
  const over = leftCents < 0 ? t('budget.over_by', { amount: formatMoney(-leftCents) }) : undefined
  return (
    <div className={cx('text-right', className, over && 'font-medium text-red-700')}>
      <span className="inline-flex items-center gap-1" title={over}>
        {over && <Icon name="alert-triangle" size={12} />}
        <Money cents={leftCents} />
        {over && <span className="sr-only">{over}</span>}
      </span>
    </div>
  )
}

function CategoryRow({ type, row, future, previousLabel, onSetPlanned, onShowTransactions, onSetCarryOver }: {
  type: CategoryType
  row: BudgetCategoryRow
} & RowProps) {
  const { t } = useTranslation()
  const income = !isOutgoing(type)
  const unplanned = isUnplanned(type, row)
  const lastMonth = roundUpToUnit(row.previousActualCents)
  const spentLabel = t('budget.spent_of', { spent: formatMoney(row.actualCents), available: formatMoney(row.availableCents) })

  return (
    <div id={`budget-row-${row.id}`} className={cx(COLS, 'min-h-12 border-b border-gray-100 py-1.5 last:border-b-0 hover:bg-surface-hover', unplanned && 'bg-warning/40')}>
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-sm text-fg" title={row.name}>{row.name}</span>
          {row.archived && <Badge tone="neutral">{t('budget.archived')}</Badge>}
          {unplanned && <Badge tone="warning">{t('budget.not_planned')}</Badge>}
          {row.carryOver && !income && (
            <span className="shrink-0 text-fg-muted" title={t('budget.carry_hint')}>
              <Icon name="repeat" size={12} />
              <span className="sr-only">{t('budget.carry_hint')}</span>
            </span>
          )}
        </div>
        {row.carriedInCents > 0 && (
          <div className="text-xs text-gray-500">{t('budget.carried_in', { amount: formatMoney(row.carriedInCents), month: previousLabel })}</div>
        )}
      </div>
      <div>
        {row.archived
          ? <div className="text-right text-sm"><Money cents={row.plannedCents} /></div>
          : <PlannedCell name={row.name} cents={row.plannedCents} onSave={cents => onSetPlanned(row.id, cents)} />}
        {!row.archived && row.plannedCents === 0 && row.suggestedCents > 0 && (
          // The monthly cost of the category's bills (a yearly charge spread over 12), one click from the plan
          <button
            type="button"
            onClick={() => void onSetPlanned(row.id, row.suggestedCents).catch(() => undefined)}
            title={t('recurring.budget_use_hint', { amount: formatMoney(row.suggestedCents), name: row.name })}
            className="mt-0.5 block w-full text-right text-xs text-gray-500 hover:text-accent"
          >
            {t('recurring.budget_suggested', { amount: formatMoney(row.suggestedCents) })} · <span className="font-medium text-accent">{t('recurring.budget_use')}</span>
          </button>
        )}
      </div>
      <div className="text-right text-sm">{future ? <span className="text-gray-500">—</span> : <Money cents={row.actualCents} />}</div>
      <LeftCell income={income} plannedCents={row.plannedCents} leftCents={row.leftCents} future={future} className="text-sm" />
      <div>
        {!future && (row.availableCents > 0 || row.actualCents > 0) && (
          <Meter value={row.actualCents} max={row.availableCents} tone={meterTone(row.actualCents, row.availableCents, income)} label={spentLabel} />
        )}
      </div>
      <div>
        <ActionMenu
          label={t('budget.row_more', { name: row.name })}
          items={[
            { id: 'transactions', label: t('budget.action_transactions'), icon: 'receipt', onSelect: () => onShowTransactions(row.id) },
            {
              id: 'last-month',
              label: t('budget.action_last_month', { amount: formatMoney(lastMonth) }),
              icon: 'copy',
              disabled: row.archived || lastMonth === 0 || lastMonth === row.plannedCents,
              reason: row.archived ? t('budget.archived') : lastMonth === 0 ? t('budget.no_last_month') : undefined,
              onSelect: () => void onSetPlanned(row.id, lastMonth).catch(() => undefined),
            },
            ...(income ? [] : [{
              id: 'carry',
              label: t(row.carryOver ? 'budget.action_carry_off' : 'budget.action_carry_on'),
              icon: 'repeat' as const,
              onSelect: () => onSetCarryOver(row.id, !row.carryOver),
            }]),
          ]}
        />
      </div>
    </div>
  )
}
