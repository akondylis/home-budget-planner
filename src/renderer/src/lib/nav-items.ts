// Sidebar destinations, shared by the sidebar and the command palette.

import type { IconName } from '../components/shell/icons'
import type { View } from '../types'

export type NavItem = {
  id: View
  labelKey: string
  icon: IconName
  /** Extra words the command palette matches (English and Greek, no accents) */
  keywords?: string
}

export interface NavGroup {
  /** Heading above the group; the first one has none */
  labelKey?: string
  items: NavItem[]
}

/** Grouped by the question they answer: how are we doing · this month · what is due · the wider picture */
export const NAV_GROUPS: NavGroup[] = [
  { items: [{ id: 'overview', labelKey: 'nav.overview', icon: 'dashboard' }] },
  {
    labelKey: 'nav.group_month',
    items: [
      { id: 'transactions', labelKey: 'nav.transactions', icon: 'receipt' },
      { id: 'budget', labelKey: 'nav.budget', icon: 'target' },
    ],
  },
  {
    labelKey: 'nav.group_payments',
    items: [
      { id: 'recurring', labelKey: 'nav.recurring', icon: 'repeat', keywords: 'bills subscriptions fixed costs παγια συνδρομες λογαριασμοι ρευμα νερο ενοικιο' },
      { id: 'calendar', labelKey: 'nav.calendar', icon: 'calendar-days', keywords: 'calendar payment calendar pay days due dates bills month year ics ημερολογιο πληρωμων πληρωμες μισθος ημερομηνιες ληξη' },
      { id: 'debts', labelKey: 'nav.debts', icon: 'credit-card' },
    ],
  },
  {
    labelKey: 'nav.group_picture',
    items: [
      { id: 'accounts', labelKey: 'nav.accounts', icon: 'bank' },
      { id: 'goals', labelKey: 'nav.goals', icon: 'piggy-bank', keywords: 'saving goals sinking fund set aside holidays emergency στοχοι αποταμιευση στην ακρη διακοπες κουμπαρας' },
      { id: 'projections', labelKey: 'nav.projections', icon: 'trending-up' },
      { id: 'reports', labelKey: 'nav.reports', icon: 'chart' },
    ],
  },
]

export const MAIN_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap(g => g.items)

export const FOOTER_NAV_ITEMS: NavItem[] = [
  { id: 'settings', labelKey: 'nav.settings', icon: 'settings' },
]
