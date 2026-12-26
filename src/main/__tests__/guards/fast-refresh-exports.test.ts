// React Fast Refresh only hot-swaps a module whose runtime exports are all components. A `.tsx` that also
// exports a hook, a helper or a constant reloads everything that imports it: put those in a sibling `.ts` file.
import { describe, expect, it } from 'vitest'
import { sources } from './sources'

/** A component is PascalCase with at least one lower-case letter; hooks, helpers and ALL_CAPS constants are not */
const isComponentName = (name: string) => /^[A-Z][A-Za-z0-9]*$/.test(name) && /[a-z]/.test(name)

/** Runtime exports of a `.tsx` source that are not components */
export function nonComponentExports(source: string): string[] {
  const found: string[] = []
  for (const m of source.matchAll(/^export\s+(?:async\s+)?(?:function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)([^\n]*)/gm)) {
    if (!isComponentName(m[1]) || /=\s*(?:React\.)?createContext\(/.test(m[2])) found.push(m[1])
  }
  // `export { a, type B, c as D }`: type-only names are erased, the rest are runtime values
  for (const m of source.matchAll(/^export\s*\{([^}]*)\}/gm)) {
    for (const part of m[1].split(',').map(p => p.trim())) {
      if (!part || /^type\s/.test(part)) continue
      const name = part.split(/\s+as\s+/).pop()!.trim()
      if (!isComponentName(name)) found.push(name)
    }
  }
  return found
}

/** Exports that predate the rule (2026-12-26). The list only shrinks: move them when their file is next changed. */
const KNOWN: string[] = [
  'components/accounts/CardListEditor.tsx newCardKey',
  'components/banks/BanksSection.tsx BANKS_SECTION_ID',
  'components/budget/BudgetTable.tsx isUnplanned',
  'components/charts/LineChart.tsx moveWithKeys',
  'components/charts/LineChart.tsx useChartWidth',
  'components/debts/DebtCard.tsx DEBT_KIND_ICONS',
  'components/debts/DebtCard.tsx debtWho',
  'components/import/ReconciliationNote.tsx balanceGap',
  'components/import/RulePrompt.tsx merchantList',
  'components/recurring/BillRow.tsx relativeDue',
  'components/recurring/useBillActions.tsx useBillActions',
  'components/transactions/CategoryPicker.tsx categoryOptions',
  'components/transactions/TransactionFilters.tsx monthLabel',
  'components/transactions/TransactionFilters.tsx rangeLabel',
  'components/transactions/TransactionList.tsx rowTitle',
  'components/ui/DateInput.tsx shiftDay',
  'components/ui/HoverCard.tsx placeHoverCard',
  'components/ui/List.tsx LIST_GRID',
  'components/ui/List.tsx TABLE_ROW',
  'components/ui/List.tsx joinMeta',
  'components/ui/Modal.tsx isModalOpen',
  'components/ui/Popover.tsx autofocusTarget',
  'components/ui/Popover.tsx createPanelRegistry',
  'components/ui/Popover.tsx placePanel',
  'components/ui/Popover.tsx useHighlightIntoView',
  'components/ui/Popover.tsx usePopoverEscape',
  'components/ui/SelectMenu.tsx nextEnabledIndex',
  'components/ui/SelectMenu.tsx showCreate',
  'components/ui/SelectMenu.tsx visibleOptions',
  'components/ui/StatusBadge.tsx DRAFT_ICON',
  'components/ui/StatusBadge.tsx DRAFT_TONE',
  'components/ui/StatusBadge.tsx PAYMENT_STATUS_ICONS',
  'components/ui/StatusBadge.tsx PAYMENT_STATUS_KEYS',
  'components/ui/StatusBadge.tsx PAYMENT_STATUS_TONES',
]

describe('Fast Refresh: renderer .tsx files export only components and types', () => {
  it('should add no new hook, helper or constant export, and drop fixed ones from KNOWN', () => {
    const found = sources('renderer').filter(f => f.path.endsWith('.tsx'))
      .flatMap(f => nonComponentExports(f.text).map(name => `${f.path.replace('renderer/src/', '')} ${name}`))
    expect(found.filter(x => !KNOWN.includes(x)), 'move these into a sibling .ts file').toEqual([])
    expect(KNOWN.filter(x => !found.includes(x)), 'remove these from KNOWN').toEqual([])
  })

  it('should flag hooks, helpers, constants and contexts but let components and types through', () => {
    const source = [
      'export function useThing() {}', 'export const GRID = 1', 'export const Ctx = createContext(null)',
      'export { Thing, helper, type Props }', 'export function Badge() {}', 'export const Card = memo(() => null)', 'export type Tone = string',
    ].join('\n')
    expect(nonComponentExports(source)).toEqual(['useThing', 'GRID', 'Ctx', 'helper'])
  })
})
