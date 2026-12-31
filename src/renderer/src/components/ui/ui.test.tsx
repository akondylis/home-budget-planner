import { beforeAll, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import i18next from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '../../i18n/en.json'
import {
  ActionMenu,
  ActiveFilterPills,
  Badge,
  Banner,
  Button,
  ConfirmDialog,
  MenuList,
  CollapsibleCard,
  CopyButton,
  DraftBadge,
  EmptyCard,
  FilterChip,
  FilterPopoverButton,
  IconButton,
  joinMeta,
  ListRow,
  Meter,
  Money,
  PAYMENT_STATUS_TONES,
  MetaLine,
  Modal,
  Pagination,
  SectionHeader,
  SelectMenu,
  SortHeader,
  StatusBadge,
  cx,
  nextEnabledIndex,
  showCreate,
  visibleOptions,
  Field,
  Input,
  Segmented,
  SummaryCard,
} from '.'
import { autofocusTarget, createPanelRegistry, placePanel } from './Popover'
import { ListCard, TableScroller, TruncCell } from './List'
import { RulePrompt } from '../import/RulePrompt'
import { DateInput, shiftDay } from './DateInput'
import { setDateFormat } from '../../lib/date-format'

beforeAll(async () => {
  await i18next.use(initReactI18next).init({
    resources: { en: { translation: en } },
    lng: 'en',
    interpolation: { escapeValue: false },
  })
})

const noop = vi.fn()

describe('ActionMenu', () => {
  it('starts closed: a labelled "more" button that announces its menu', () => {
    const html = renderToStaticMarkup(
      <ActionMenu label="More for Fuel" items={[{ id: 'a', label: 'Archive', icon: 'archive', onSelect: noop }]} />,
    )
    expect(html).toContain('aria-label="More for Fuel"')
    expect(html).toContain('aria-haspopup="menu"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).not.toContain('Archive')
  })
})

describe('MenuList', () => {
  const items = [
    { id: 'edit', label: 'Edit', icon: 'pencil' as const, onSelect: noop },
    { id: 'rule', label: 'Create a rule', icon: 'repeat' as const, onSelect: noop, disabled: true, reason: 'No bank text' },
    { id: 'delete', label: 'Delete', icon: 'trash' as const, onSelect: noop, danger: true, separated: true },
  ]

  it('lists the items as a labelled menu, the first enabled one focused', () => {
    const html = renderToStaticMarkup(<MenuList label="Actions for Fuel" items={items} onClose={noop} />)
    expect(html).toContain('role="menu"')
    expect(html).toContain('aria-label="Actions for Fuel"')
    expect(html.match(/role="menuitem"/g)).toHaveLength(3)
    expect(html.indexOf('data-autofocus')).toBeLessThan(html.indexOf('Edit'))
  })

  it('says why an item is disabled, and sets a destructive one apart in red', () => {
    const html = renderToStaticMarkup(<MenuList label="Actions" items={items} onClose={noop} />)
    expect(html).toContain('No bank text')
    expect(html).toMatch(/border-t[^"]*"[^>]*>.*Delete/)
    expect(html).toContain('text-red-700')
  })
})

describe('RulePrompt', () => {
  it('asks about one merchant by name', () => {
    const html = renderToStaticMarkup(<RulePrompt merchants={['ΒΑΣΙΛΟΠΟΥΛΟΣ']} categoryName="Groceries" onAccept={noop} onDismiss={noop} />)
    expect(html).toContain('Always put “ΒΑΣΙΛΟΠΟΥΛΟΣ” in Groceries?')
  })

  it('names the first two of several merchants and counts the rest', () => {
    const html = renderToStaticMarkup(<RulePrompt merchants={['A', 'B', 'C', 'D']} categoryName="Groceries" onAccept={noop} onDismiss={noop} />)
    expect(html).toContain('«A», «B» and 2 more')
    expect(html).toContain('One rule each')
  })

  it('joins two merchants with "and"', () => {
    const html = renderToStaticMarkup(<RulePrompt merchants={['A', 'B']} categoryName="Groceries" onAccept={noop} onDismiss={noop} />)
    expect(html).toContain('«A» and «B»')
  })

  it('floats at the bottom of the window when asked', () => {
    const html = renderToStaticMarkup(<RulePrompt merchants={['A']} categoryName="Groceries" floating onAccept={noop} onDismiss={noop} />)
    expect(html).toContain('fixed')
    expect(html).toContain('bottom-4')
    expect(html).toContain('aria-live="polite"')
  })
})

describe('Banner', () => {
  it('gives warnings an amber surface with an accent edge', () => {
    const html = renderToStaticMarkup(<Banner tone="warning">Boards missing</Banner>)
    expect(html).toContain('bg-warning')
    expect(html).toContain('border-l-warning-fg')
    expect(html).toContain('Boards missing')
  })

  it('uses soft green for success and a muted surface for info', () => {
    expect(renderToStaticMarkup(<Banner tone="success">Done</Banner>)).toContain('bg-success')
    const info = renderToStaticMarkup(<Banner tone="info">Note</Banner>)
    expect(info).toContain('bg-neutral')
    expect(info).not.toContain('border-l-4')
  })

  it('renders an action and can hide the icon', () => {
    const html = renderToStaticMarkup(
      <Banner tone="info" icon={null} action={<button type="button">Open</button>}>Note</Banner>,
    )
    expect(html).toContain('>Open</button>')
    expect(html).not.toContain('<svg')
  })
})

describe('cx', () => {
  it('joins truthy class names only', () => {
    expect(cx('a', false, null, undefined, 'b', '')).toBe('a b')
  })
})

describe('joinMeta / MetaLine', () => {
  it('joins parts with mid-dots and skips empty ones', () => {
    expect(joinMeta(['18/10/2026', null, 'Rd 4', '', false, undefined, 6])).toBe('18/10/2026 • Rd 4 • 6')
  })

  it('renders a single truncated muted line', () => {
    const html = renderToStaticMarkup(<MetaLine parts={['a', null, 'b']} />)
    expect(html).toContain('a • b')
    expect(html).toContain('truncate')
    expect(html).toContain('text-gray-500')
  })
})

describe('Button', () => {
  it('maps variant and size to the shared classes', () => {
    const html = renderToStaticMarkup(<Button variant="primary" size="sm">Go</Button>)
    expect(html).toContain('btn-primary')
    expect(html).toContain('btn-sm')
    expect(html).toContain('type="button"')
  })

  it('disables itself and shows a spinner while loading', () => {
    const html = renderToStaticMarkup(<Button loading icon="check">Save</Button>)
    expect(html).toContain('disabled=""')
    expect(html).toContain('aria-busy="true"')
    expect(html).toContain('animate-spin')
  })
})

describe('IconButton', () => {
  it('uses the label for both tooltip and screen readers', () => {
    const html = renderToStaticMarkup(<IconButton icon="trash" label="Delete" variant="danger" />)
    expect(html).toContain('title="Delete"')
    expect(html).toContain('aria-label="Delete"')
    expect(html).toContain('btn-icon-danger')
  })
})

describe('Badge / StatusBadge', () => {
  it('applies the tone class', () => {
    expect(renderToStaticMarkup(<Badge tone="success">Win</Badge>)).toContain('badge-success')
  })

  it('maps payment status to semantic tones', () => {
    expect(PAYMENT_STATUS_TONES).toEqual({
      UPCOMING: 'info',
      DUE: 'warning',
      OVERDUE: 'danger',
      PAID: 'success',
      SKIPPED: 'neutral',
    })
    const html = renderToStaticMarkup(<StatusBadge status="PAID" />)
    expect(html).toContain('badge-success')
    expect(html).toContain(en.status.paid)
  })

  it('gives every draft the warning tone with the pencil icon', () => {
    const draft = renderToStaticMarkup(<DraftBadge>Draft</DraftBadge>)
    expect(draft).toContain('badge-warning')
    expect(draft).toContain('<svg')
  })
})

describe('Modal', () => {
  it('renders a labelled dialog with a close button and footer', () => {
    const html = renderToStaticMarkup(
      <Modal title="Edit account" onClose={noop} footer={<span>FOOTER</span>}>
        BODY
      </Modal>,
    )
    expect(html).toContain('role="dialog"')
    expect(html).toContain('aria-label="Edit account"')
    expect(html).toContain(`aria-label="${en.common.close}"`)
    expect(html).toContain('z-50')
    expect(html.indexOf('BODY')).toBeLessThan(html.indexOf('FOOTER'))
  })

  it('renders only the panel in bare mode', () => {
    const html = renderToStaticMarkup(<Modal title="Editor" onClose={noop} bare>CONTENT</Modal>)
    expect(html).toContain('CONTENT')
    expect(html).not.toContain(`aria-label="${en.common.close}"`)
  })
})

describe('DateInput', () => {
  it('shows the day in the format chosen in Settings, with its pattern and a calendar button', () => {
    setDateFormat('dd MMM yyyy')
    const html = renderToStaticMarkup(<DateInput id="d" value="2026-03-05" onChange={noop} invalid />)
    // Month-name formats are typed as numbers
    expect(html).toContain('value="05/03/2026"')
    expect(html).toContain('placeholder="DD/MM/YYYY"')
    expect(html).toContain('aria-invalid="true"')
    expect(html).toContain(`aria-label="${en.ui.date_pick}"`)
    setDateFormat('MM/dd/yyyy')
    expect(renderToStaticMarkup(<DateInput value="2026-03-05" onChange={noop} />)).toContain('value="03/05/2026"')
    setDateFormat('dd/MM/yyyy')
  })

  it('moves a day across month and year ends', () => {
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftDay('2028-03-01', -1)).toBe('2028-02-29')
  })
})

describe('ConfirmDialog', () => {
  it('puts Cancel (ghost) before the confirm action in the tone colour', () => {
    const html = renderToStaticMarkup(
      <ConfirmDialog title="Delete?" message="Sure?" confirmLabel="Delete" tone="danger" onConfirm={noop} onCancel={noop} />,
    )
    const cancel = html.indexOf('btn-ghost')
    const confirm = html.indexOf('btn-danger')
    expect(cancel).toBeGreaterThan(-1)
    expect(confirm).toBeGreaterThan(cancel)
    expect(html).toContain(en.common.cancel)
    expect(html).toContain('Sure?')
  })
})

describe('CopyButton', () => {
  it('renders a labelled copy button that stays hidden until hover or focus', () => {
    const html = renderToStaticMarkup(<CopyButton value="info@club.gr" />)
    expect(html).toContain(`aria-label="${en.app.copy}"`)
    expect(html).toContain('opacity-0')
    expect(html).toContain('group-hover:opacity-100')
    expect(html).not.toContain(en.app.copied)
  })
})

describe('Popover nesting registry', () => {
  // Stands in for a portaled panel: contains only the nodes it was given
  const panel = (...nodes: object[]) => ({ current: { contains: (n: unknown) => nodes.includes(n as object) } as unknown as HTMLElement })

  it('counts a click in a registered child panel as inside', () => {
    const registry = createPanelRegistry()
    const inChild = {} as Node
    const elsewhere = {} as Node
    registry.register(panel(inChild))
    expect(registry.contains(inChild)).toBe(true)
    expect(registry.contains(elsewhere)).toBe(false)
  })

  it('forgets a child panel once it unregisters', () => {
    const registry = createPanelRegistry()
    const inChild = {} as Node
    const unregister = registry.register(panel(inChild))
    unregister()
    expect(registry.size()).toBe(0)
    expect(registry.contains(inChild)).toBe(false)
  })
})

describe('Pagination', () => {
  it('stays hidden with a single page and no size picker', () => {
    expect(renderToStaticMarkup(<Pagination page={0} totalPages={1} onChange={noop} />)).toBe('')
  })

  it('shows the row range and the page-size picker', () => {
    const html = renderToStaticMarkup(
      <Pagination page={1} totalPages={6} onChange={noop} pageSize={25} pageSizes={[10, 25, 50]} total={142} onPageSizeChange={noop} />,
    )
    expect(html).toContain('26–50 of 142')
    expect(html).toContain(en.ui.page_size)
    expect(html).toContain('2 / 6')
    expect(html).toContain('<option value="50">50</option>')
  })

  it('keeps the size picker but drops the pager when every row fits on one page', () => {
    const html = renderToStaticMarkup(
      <Pagination page={0} totalPages={1} onChange={noop} pageSize={25} pageSizes={[10, 25, 50]} total={18} onPageSizeChange={noop} />,
    )
    expect(html).toContain('1–18 of 18')
    expect(html).not.toContain(en.ui.page_next)
  })

  it('hides when the rows fit in the smallest page', () => {
    const html = renderToStaticMarkup(
      <Pagination page={0} totalPages={1} onChange={noop} pageSize={10} pageSizes={[10, 25, 50]} total={7} onPageSizeChange={noop} />,
    )
    expect(html).toBe('')
  })
})

describe('Field', () => {
  const messageId = (html: string) => /<p id="([^"]+)"/.exec(html)?.[1]

  it('should link its error to the control and mark it invalid', () => {
    const html = renderToStaticMarkup(<Field label="Name" error="Give a name" hint="Any name"><Input /></Field>)
    expect(html).toContain(`aria-describedby="${messageId(html)}"`)
    expect(html).toContain('aria-invalid="true"')
  })

  it('should link a hint without marking the control invalid', () => {
    const html = renderToStaticMarkup(<Field label="Date" hint="Today"><DateInput value="" onChange={noop} /></Field>)
    expect(html).toContain(`aria-describedby="${messageId(html)}"`)
    expect(html).not.toContain('aria-invalid')
  })

  it('should add nothing without a message, and let the control\'s own link win', () => {
    expect(renderToStaticMarkup(<Field label="Note"><Input /></Field>)).not.toMatch(/aria-describedby|aria-invalid/)
    expect(renderToStaticMarkup(<Field label="Card" hint="x"><Input aria-describedby="own" /></Field>)).toContain('aria-describedby="own"')
  })
})

describe('Segmented', () => {
  const stops = (html: string) => [...html.matchAll(/tabindex="0"[^>]*>([^<]+)/g)].map(m => m[1])
  const render = (value: string, disabled = false) => renderToStaticMarkup(
    <Segmented label="View" value={value} onChange={noop} options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B', disabled }, { value: 'c', label: 'C' }]} />,
  )

  it('should be one Tab stop: the chosen option, or the first enabled one', () => {
    expect(stops(render('c'))).toEqual(['C'])
    expect(stops(render('b', true))).toEqual(['A'])
    expect(stops(render('none'))).toEqual(['A'])
  })
})

describe('SummaryCard', () => {
  it('should draw the first figure largest and make only linked cells buttons', () => {
    const html = renderToStaticMarkup(<SummaryCard items={[{ label: 'Left', value: '10', onOpen: noop, title: 'Open budget' }, { label: 'Income', value: '20' }]} />)
    expect(html.match(/figure-lead/g)).toHaveLength(1)
    expect(html.indexOf('figure-lead')).toBeLessThan(html.indexOf('20'))
    expect(html.match(/<button/g)).toHaveLength(1)
  })
})

describe('SortHeader', () => {
  it('marks the sorted column and its direction', () => {
    const html = renderToStaticMarkup(<SortHeader direction="asc" onSort={noop}>Date</SortHeader>)
    expect(html).toContain(`aria-label="Date, ${en.ui.sort_asc}"`)
    expect(html).toContain('rotate-180')
  })

  it('shows no arrow on an idle column', () => {
    const html = renderToStaticMarkup(<SortHeader direction={null} onSort={noop}>Score</SortHeader>)
    expect(html).toContain(`aria-label="${en.ui.sort}: Score"`)
    expect(html).not.toContain('<svg')
  })

  it('should be a column header only inside a real table', () => {
    const cell = renderToStaticMarkup(<SortHeader direction="asc" onSort={noop}>Date</SortHeader>)
    expect(cell).not.toMatch(/columnheader|aria-sort/)
    const th = renderToStaticMarkup(<table><thead><tr><SortHeader as="th" direction="asc" onSort={noop}>Date</SortHeader></tr></thead></table>)
    expect(th).toContain('aria-sort="ascending"')
  })
})

describe('Filter popover parts', () => {
  it('shows the active filter count on the button', () => {
    const html = renderToStaticMarkup(<FilterPopoverButton count={3} onClearAll={noop}>x</FilterPopoverButton>)
    expect(html).toContain(en.ui.filters)
    expect(html).toContain('(3)')
    expect(renderToStaticMarkup(<FilterPopoverButton count={0} onClearAll={noop}>x</FilterPopoverButton>)).not.toContain('(0)')
  })

  it('FilterChip exposes its pressed state', () => {
    expect(renderToStaticMarkup(<FilterChip active onClick={noop}>Draft</FilterChip>)).toContain('aria-pressed="true"')
  })

  it('ActiveFilterPills renders one removable pill each, or nothing', () => {
    const html = renderToStaticMarkup(
      <ActiveFilterPills pills={[{ key: 'a', label: 'Wins', onRemove: noop }]} onClearAll={noop} />,
    )
    expect(html).toContain('Remove filter: Wins')
    expect(html).toContain(en.ui.filter_clear_all)
    expect(renderToStaticMarkup(<ActiveFilterPills pills={[]} onClearAll={noop} />)).toBe('')
  })
})

describe('ListRow', () => {
  it('opens on click, and in the background on a middle click', () => {
    const onOpen = vi.fn()
    const row = ListRow({ cols: 'grid', onOpen, children: null })
    const inner = row.props.children[0].props
    inner.onClick()
    expect(onOpen).toHaveBeenLastCalledWith()
    inner.onAuxClick({ button: 1, preventDefault: noop, stopPropagation: noop })
    expect(onOpen).toHaveBeenLastCalledWith({ background: true })
  })

  it('has no click handlers without onOpen', () => {
    const inner = ListRow({ cols: 'grid', children: null }).props.children[0].props
    expect(inner.onClick).toBeUndefined()
    expect(inner.onAuxClick).toBeUndefined()
  })
})

describe('SelectMenu', () => {
  const options = [{ value: '2026a', label: '2026a' }, { value: '2025b', label: '2025b', disabled: true }, { value: '2025a', label: '2025a' }]

  it('shows the chosen option in a kit-styled trigger, closed', () => {
    const html = renderToStaticMarkup(<SelectMenu ariaLabel="From" value="2025a" options={options} onChange={() => {}} />)
    expect(html).toContain('select-field')
    expect(html).toContain('aria-haspopup="listbox"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('aria-label="From"')
    expect(html).toContain('>2025a<')
    expect(html).not.toContain('role="option"')
  })

  it('shows the placeholder while nothing is chosen', () => {
    const html = renderToStaticMarkup(<SelectMenu ariaLabel="Club" value={null} placeholder="Pick a club" options={[]} onChange={() => {}} />)
    expect(html).toContain('Pick a club')
  })

  it('moves the keyboard highlight over enabled options only, wrapping around', () => {
    expect(nextEnabledIndex(options, 0, 1)).toBe(2)
    expect(nextEnabledIndex(options, 2, 1)).toBe(0)
    expect(nextEnabledIndex(options, 0, -1)).toBe(2)
    expect(nextEnabledIndex([{ disabled: true }], 0, 1)).toBe(-1)
  })

  it('skips section headings with the keyboard', () => {
    const grouped = [{ kind: 'heading' as const }, {}, { kind: 'heading' as const }, {}]
    expect(nextEnabledIndex(grouped, 1, 1)).toBe(3)
    expect(nextEnabledIndex(grouped, -1, 1)).toBe(1)
  })

  describe('visibleOptions', () => {
    const grouped = [
      { value: 'g1', label: 'Bills', kind: 'heading' as const },
      { value: 'c1', label: 'Ρεύμα', searchText: 'Ρεύμα Bills' },
      { value: 'g2', label: 'Spending', kind: 'heading' as const },
      { value: 'c2', label: 'Σούπερ μάρκετ', searchText: 'Σούπερ μάρκετ Spending' },
    ]

    it('returns every option without a query', () => {
      expect(visibleOptions(grouped, '')).toBe(grouped)
    })

    it('keeps a heading over its matching options and drops empty sections', () => {
      expect(visibleOptions(grouped, 'souper').map(o => o.value)).toEqual(['g2', 'c2'])
    })

    it('finds every option of a section by the section name', () => {
      expect(visibleOptions(grouped, 'bills').map(o => o.value)).toEqual(['g1', 'c1'])
    })
  })

  describe('showCreate', () => {
    const grouped = [
      { value: 'g1', label: 'Spending', kind: 'heading' as const },
      { value: 'c1', label: 'Σούπερ μάρκετ', searchText: 'Σούπερ μάρκετ Spending' },
    ]

    it('is off without a query', () => {
      expect(showCreate(grouped, '  ')).toBe(false)
    })

    it('is off when the query names an option, ignoring accents and case', () => {
      expect(showCreate(grouped, 'σουπερ ΜΑΡΚΕΤ ')).toBe(false)
    })

    it('is on for a new name, even one that matches part of an option or a heading', () => {
      expect(showCreate(grouped, 'Οπωροπωλείο')).toBe(true)
      expect(showCreate(grouped, 'Σούπερ')).toBe(true)
      expect(showCreate(grouped, 'Spending')).toBe(true)
    })
  })
})

describe('CollapsibleCard', () => {
  it('follows the open prop in controlled mode', () => {
    const closed = renderToStaticMarkup(<CollapsibleCard id="c" title="2025b" summary="+1" open={false} onToggle={() => {}}>Body</CollapsibleCard>)
    expect(closed).toContain('aria-expanded="false"')
    expect(closed).toContain('+1')
    expect(closed).not.toContain('Body')
    const open = renderToStaticMarkup(<CollapsibleCard id="c" title="2025b" open onToggle={() => {}}>Body</CollapsibleCard>)
    expect(open).toContain('aria-expanded="true"')
    expect(open).toContain('Body')
  })
})

describe('placePanel', () => {
  const viewport = { width: 1000, height: 800 }
  const box = (left: number, top: number, width = 100, height = 32) => ({ left, top, right: left + width, bottom: top + height, width })
  const panel = { width: 400, height: 300 }

  it('lines up with the anchor when the panel fits', () => {
    expect(placePanel(box(500, 100), panel, viewport, 'end')).toMatchObject({ top: 136, left: 200 })
    expect(placePanel(box(500, 100), panel, viewport, 'start')).toMatchObject({ top: 136, left: 500 })
  })

  it('end-aligned near the left edge flips to the start edge, staying under the anchor', () => {
    expect(placePanel(box(240, 100), panel, viewport, 'end').left).toBe(240)
  })

  it('start-aligned near the right edge flips to the end edge', () => {
    expect(placePanel(box(800, 100), panel, viewport, 'start').left).toBe(900 - 400)
  })

  it('is clamped inside the window when neither edge fits', () => {
    expect(placePanel(box(2, 100, 20), panel, viewport, 'end').left).toBe(8)
    expect(placePanel(box(990, 100, 8), panel, viewport, 'start').left).toBe(1000 - 400 - 8)
  })

  it('a panel wider than the window is capped to it', () => {
    expect(placePanel(box(300, 100), { width: 1200, height: 300 }, viewport, 'end')).toMatchObject({ left: 8, maxWidth: 984 })
  })

  it('flips above the anchor when there is no room below', () => {
    expect(placePanel(box(500, 700), panel, viewport, 'start').top).toBe(700 - 4 - 300)
  })

  it('matchWidth keeps the anchor width as the minimum', () => {
    expect(placePanel(box(500, 100, 250), panel, viewport, 'start', true).minWidth).toBe(250)
  })

  it('matchWidth caps a wide panel to the anchor, lined up under it', () => {
    expect(placePanel(box(100, 100, 400), { width: 1200, height: 300 }, viewport, 'start', true)).toMatchObject({ left: 100, maxWidth: 400 })
  })

  it('matchWidth under a narrow anchor still allows 320px', () => {
    expect(placePanel(box(100, 100, 100), { width: 1200, height: 300 }, viewport, 'start', true).maxWidth).toBe(320)
  })
})

describe('Meter', () => {
  it('fills to the ratio, stays full when over, and exposes the value', () => {
    const half = renderToStaticMarkup(<Meter value={50} max={100} label="€50 of €100" />)
    expect(half).toContain('width:50%')
    expect(half).toContain('role="meter"')
    expect(half).toContain('aria-label="€50 of €100"')
    expect(renderToStaticMarkup(<Meter value={150} max={100} tone="danger" label="over" />)).toContain('width:100%')
    expect(renderToStaticMarkup(<Meter value={150} max={100} tone="danger" label="over" />)).toContain('bg-red-600')
    expect(renderToStaticMarkup(<Meter value={0} max={0} label="none" />)).toContain('width:0%')
  })
})

describe('SectionHeader', () => {
  it('should render the title as the chosen heading, with its count and amount', () => {
    const html = renderToStaticMarkup(<SectionHeader title="Alpha Bank" icon="bank" meta="2 accounts" amount="€1,00" as="h3" />)
    expect(html).toContain('<h3')
    expect(html).toContain('Alpha Bank')
    expect(html).toContain('2 accounts')
    expect(html).toContain('tabular-nums')
  })

  it('should default to h2 and draw the leading element instead of the icon', () => {
    const html = renderToStaticMarkup(<SectionHeader title="Mum" icon="users" leading={<i data-dot="" />} />)
    expect(html).toContain('<h2')
    expect(html).toContain('data-dot')
    expect(html).not.toContain('<svg')
  })
})

describe('EmptyCard', () => {
  it('should show the title, the next step and its button', () => {
    const html = renderToStaticMarkup(<EmptyCard icon="filter" title="Nothing" body="Clear the filters"><button>Clear</button></EmptyCard>)
    expect(html).toContain('Nothing')
    expect(html).toContain('Clear the filters')
    expect(html).toContain('<button>Clear</button>')
  })
})

describe('Banner (danger and block layout)', () => {
  it('shows errors as a red alert with an accent edge', () => {
    const html = renderToStaticMarkup(<Banner tone="danger">Could not save</Banner>)
    expect(html).toContain('role="alert"')
    expect(html).toContain('bg-danger')
    expect(html).toContain('border-l-danger-fg')
    expect(html).toContain('<svg')
    expect(renderToStaticMarkup(<Banner tone="warning">x</Banner>)).toContain('role="status"')
  })

  it('switches to the block layout with a title and an action row', () => {
    const html = renderToStaticMarkup(
      <Banner tone="danger" title="Import failed" actions={<button type="button">Retry</button>}>The file is not a statement</Banner>,
    )
    expect(html).toContain('items-start')
    expect(html).toContain('<div class="font-semibold">Import failed</div>')
    expect(html).toContain('>Retry</button>')
  })
})

describe('IconButton size="field"', () => {
  it('matches a field height', () => {
    const html = renderToStaticMarkup(<IconButton icon="trash" label="Remove" size="field" />)
    expect(html).toContain('btn-icon-field')
    expect(html).not.toContain('btn-icon-sm')
  })
})

describe('TableScroller / TruncCell / ListCard scrollX', () => {
  it('truncates one-line text and keeps the full text as a tooltip', () => {
    const html = renderToStaticMarkup(<TruncCell text="Σούπερ μάρκετ Γαλαξίας Παγκρατίου" />)
    expect(html).toContain('truncate')
    expect(html).toContain('title="Σούπερ μάρκετ Γαλαξίας Παγκρατίου"')
  })

  it('wraps a fixed-layout table in a sideways scroller', () => {
    const html = renderToStaticMarkup(<TableScroller minWidth="min-w-[44rem]"><tbody /></TableScroller>)
    expect(html).toContain('<div class="overflow-x-auto"><table class="w-full table-fixed min-w-[44rem]">')
  })

  it('fills its column and scrolls both ways when the header should stay pinned', () => {
    const html = renderToStaticMarkup(<TableScroller stickyHead><tbody /></TableScroller>)
    expect(html).toContain('<div class="min-h-36 flex-1 overflow-auto">')
    expect(html).not.toContain('overflow-x-auto')
  })

  it('lets a list card scroll sideways only when asked', () => {
    expect(renderToStaticMarkup(<ListCard scrollX>x</ListCard>)).toContain('overflow-x-auto')
    expect(renderToStaticMarkup(<ListCard>x</ListCard>)).not.toContain('overflow-x-auto')
  })
})

describe('SelectMenu form props', () => {
  const options = [{ value: 'a', label: 'Food' }]

  it('marks an invalid, disabled field trigger', () => {
    const html = renderToStaticMarkup(
      <SelectMenu ariaLabel="Category" id="cat" value="a" options={options} onChange={() => {}} invalid disabled appearance="field" />,
    )
    expect(html).toContain('id="cat"')
    expect(html).toContain('aria-invalid="true"')
    expect(html).toContain('disabled=""')
    expect(html).toContain('border-red-500')
    expect(html).not.toContain('font-medium')
  })
})

describe('Money', () => {
  it('auto: money in is green with its sign, money out is plain text, never red', () => {
    const income = renderToStaticMarkup(<Money cents={285000} tone="auto" signed />)
    expect(income).toContain('text-success-fg')
    expect(income).toContain('+')
    const spent = renderToStaticMarkup(<Money cents={-1200} tone="auto" signed />)
    expect(spent).toBe(renderToStaticMarkup(<Money cents={-1200} signed />))
    expect(spent).not.toMatch(/danger|red/)
  })

  it('planned keeps the draft pill', () => {
    expect(renderToStaticMarkup(<Money cents={100} tone="planned" />)).toContain('amount-planned')
  })
})

describe('SelectMenu quiet look', () => {
  it('drops the frame until hover or focus, and keeps its name and list role', () => {
    const html = renderToStaticMarkup(<SelectMenu ariaLabel="Category" value="a" options={[{ value: 'a', label: 'Food' }]} onChange={() => {}} appearance="quiet" />)
    expect(html).toContain('border-transparent bg-transparent')
    expect(html).toContain('aria-label="Category"')
    expect(html).toContain('aria-haspopup="listbox"')
  })
})

describe('autofocusTarget', () => {
  const panel = (hits: Record<string, string>) => ({
    querySelector: (selector: string) => (hits[selector] ?? null) as unknown as Element,
  })

  it('prefers the element marked data-autofocus', () => {
    const target = autofocusTarget(panel({
      '[data-autofocus]': 'search',
      '[data-autofocus-within] [tabindex="0"]': 'day',
    }) as unknown as ParentNode)
    expect(target).toBe('search')
  })

  it('falls back to the roving-tabindex item inside data-autofocus-within', () => {
    expect(autofocusTarget(panel({ '[data-autofocus-within] [tabindex="0"]': 'day' }) as unknown as ParentNode)).toBe('day')
  })

  it('falls back to the first enabled control inside data-autofocus-first', () => {
    const calls: string[] = []
    const target = autofocusTarget({
      querySelector: (selector: string) => {
        calls.push(selector)
        return (selector.startsWith('[data-autofocus-first] button:not([disabled])') ? 'first' : null) as unknown as Element
      },
    } as unknown as ParentNode)
    expect(target).toBe('first')
    expect(calls[2]).toContain('[data-autofocus-first] input:not([disabled])')
  })
})
