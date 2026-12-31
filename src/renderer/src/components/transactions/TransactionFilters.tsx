import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActiveFilterPills, FilterChip, FilterPopoverButton, FilterSection, IconButton, Input, PeriodSwitcher, SelectMenu, Toolbar, type ActiveFilterPill } from '../ui'
import { Icon } from '../shell/icons'
import { CategoryPicker } from './CategoryPicker'
import { activeAccounts, useLedgerStore } from '../../store/ledger'
import { currentMonth, useTransactionsStore } from '../../store/transactions'
import { addMonths } from '../../../../shared/date-only'
import { CATEGORY_TYPES, type CategoryType } from '../../../../shared/ledger'
import { HOUSEHOLD } from '../../../../shared/members'
import { MemberDot } from '../members/MemberDot'
import { activeMembers } from '../../lib/members'
import { findCategory } from '../../lib/ledger'
import { NO_PANEL_FILTERS, countPanelFilters, monthLabel, rangeLabel } from '../../lib/log-filters'

const SEARCH_DELAY_MS = 250

/** One row: month · search · Filters (n) · To categorise (n), with a removable chip per filter under it; changes apply live */
export function TransactionFilters() {
  const { t, i18n } = useTranslation()
  const filter = useTransactionsStore(s => s.filter)
  const setFilter = useTransactionsStore(s => s.setFilter)
  const accounts = useLedgerStore(s => s.accounts)
  const categories = useLedgerStore(s => s.categories)
  const members = useLedgerStore(s => s.members)
  const uncategorisedCount = useTransactionsStore(s => s.data?.uncategorisedCount ?? 0)
  const searchFocus = useTransactionsStore(s => s.searchFocus)
  const searchRef = useRef<HTMLInputElement>(null)
  // Typed text; the store follows after a pause so each key does not reload the log
  const [query, setQuery] = useState(filter.query)

  useEffect(() => {
    if (query === filter.query) return
    const timer = setTimeout(() => setFilter({ query }), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [query])

  // "Clear all" and links from other screens reset the search
  useEffect(() => { setQuery(filter.query) }, [filter.query])

  useEffect(() => {
    if (searchFocus > 0) searchRef.current?.focus()
  }, [searchFocus])

  function clearSearch() {
    setQuery('')
    setFilter({ query: '' })
    searchRef.current?.focus()
  }

  const clearPanel = () => setFilter({ ...NO_PANEL_FILTERS })
  const thisMonth = filter.month === currentMonth()
  const member = members.find(m => m.id === filter.memberId)
  const category = findCategory(categories, filter.categoryId)
  const wholeGroup = categories.some(g => g.id === filter.categoryId)
  const pills: ActiveFilterPill[] = []
  if (filter.accountId) pills.push({ key: 'account', label: accounts.find(a => a.id === filter.accountId)?.name ?? t('log.account'), onRemove: () => setFilter({ accountId: null }) })
  if (filter.categoryType) pills.push({ key: 'type', label: t(`categories.type.${filter.categoryType}`), onRemove: () => setFilter({ categoryType: null }) })
  if (filter.categoryId) {
    const name = category?.name ?? t('log.category')
    pills.push({ key: 'category', label: wholeGroup ? t('categories.all_in_group', { group: name }) : name, onRemove: () => setFilter({ categoryId: null }) })
  }
  if (filter.memberId) {
    const name = filter.memberId === HOUSEHOLD ? t('members.household') : member?.name ?? ''
    pills.push({ key: 'member', label: `${t('log.for')}: ${name}`, onRemove: () => setFilter({ memberId: null }) })
  }

  return (
    <>
      <Toolbar
        period={
          <PeriodSwitcher
            groupLabel={t('log.month')}
            label={filter.range ? rangeLabel(filter.range) : filter.month ? monthLabel(filter.month, i18n.language) : t('log.all_months')}
            prevLabel={t('log.prev_month')}
            nextLabel={t('log.next_month')}
            disabled={!filter.month}
            onChange={delta => filter.month && setFilter({ month: addMonths(filter.month, delta) })}
            todayLabel={!filter.range && !thisMonth ? t('budget.this_month') : null}
            onToday={() => setFilter({ month: currentMonth() })}
            extra={filter.range && (
              <IconButton icon="close" size="sm" label={t('log.range_clear')} onClick={() => setFilter({ range: null, month: currentMonth() })} />
            )}
          />
        }
      >
        <div className="relative min-w-52 flex-1">
          <Icon name="search" size={16} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500" />
          <Input
            ref={searchRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => { if (e.key === 'Escape' && query) { e.preventDefault(); e.stopPropagation(); clearSearch() } }}
            placeholder={t('log.search_placeholder')}
            aria-label={t('log.search')}
            className="w-full pl-8 pr-9"
          />
          {query && (
            <IconButton icon="close" size="sm" label={t('log.search_clear')} onClick={clearSearch} className="absolute right-1 top-1/2 -translate-y-1/2" />
          )}
        </div>
        <FilterPopoverButton count={countPanelFilters(filter)} onClearAll={clearPanel}>
          <div className="w-72 space-y-4">
            <FilterSection label={t('log.account')}>
              <SelectMenu<string>
                value={filter.accountId ?? ''}
                ariaLabel={t('log.account')}
                onChange={v => setFilter({ accountId: v || null })}
                options={[
                  { value: '', label: t('log.all_accounts') },
                  ...activeAccounts(accounts).map(a => ({ value: a.id, label: a.name })),
                ]}
                triggerClassName="w-full"
              />
            </FilterSection>
            <FilterSection label={t('log.type')}>
              <SelectMenu<string>
                value={filter.categoryType ?? ''}
                ariaLabel={t('log.type')}
                onChange={v => setFilter({ categoryType: (v || null) as CategoryType | null })}
                options={[
                  { value: '', label: t('log.all_types') },
                  ...CATEGORY_TYPES.map(type => ({ value: type, label: t(`categories.type.${type}`) })),
                ]}
                triggerClassName="w-full"
              />
            </FilterSection>
            <FilterSection label={t('log.category')}>
              <CategoryPicker
                categories={categories}
                value={filter.categoryId ?? ''}
                onChange={v => setFilter({ categoryId: v || null })}
                kind="ANY"
                groupsSelectable
                ariaLabel={t('log.category')}
                leading={[{ value: '', label: t('log.all_categories') }]}
              />
            </FilterSection>
            {activeMembers(members).length > 0 && (
              <FilterSection label={t('log.for')}>
                <SelectMenu<string>
                  value={filter.memberId ?? ''}
                  ariaLabel={t('log.for')}
                  onChange={v => setFilter({ memberId: v || null })}
                  options={[
                    { value: '', label: t('log.for_anyone') },
                    { value: HOUSEHOLD, label: t('members.household') },
                    ...activeMembers(members).map(m => ({ value: m.id, label: <MemberDot colour={m.colour} name={m.name} />, searchText: m.name })),
                  ]}
                  triggerClassName="w-full"
                />
              </FilterSection>
            )}
            <FilterSection label={t('log.month')}>
              <FilterChip
                active={filter.month === null && filter.range === null}
                onClick={() => setFilter(filter.month || filter.range ? { month: null, range: null } : { month: currentMonth() })}
              >
                {t('log.all_months')}
              </FilterChip>
            </FilterSection>
          </div>
        </FilterPopoverButton>
        {(uncategorisedCount > 0 || filter.uncategorised) && (
          <FilterChip
            attention
            active={filter.uncategorised}
            title={uncategorisedCount > 0 ? t('log.uncategorised_hint', { count: uncategorisedCount }) : undefined}
            onClick={() => setFilter({ uncategorised: !filter.uncategorised })}
          >
            {!filter.uncategorised && <Icon name="alert-triangle" size={12} className="shrink-0" />}
            {t('log.to_categorise')}
            {uncategorisedCount > 0 && <span className="tabular-nums">({uncategorisedCount})</span>}
          </FilterChip>
        )}
      </Toolbar>
      <ActiveFilterPills pills={pills} onClearAll={clearPanel} />
    </>
  )
}
