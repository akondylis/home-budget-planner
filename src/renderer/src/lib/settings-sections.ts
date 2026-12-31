// The Settings menu: what each section is called and where it sits. One section shows at a time.

import type { IconName } from '../components/shell/icons'

export type SettingsSection = 'parents' | 'banks' | 'categories' | 'appearance' | 'language' | 'notifications' | 'data' | 'help'

export const DEFAULT_SETTINGS_SECTION: SettingsSection = 'parents'

export interface SettingsGroup {
  labelKey: string
  items: { id: SettingsSection; labelKey: string; icon: IconName }[]
}

export const SETTINGS_GROUPS: SettingsGroup[] = [
  {
    labelKey: 'settings.household',
    items: [
      { id: 'parents', labelKey: 'settings.parents', icon: 'users' },
      { id: 'banks', labelKey: 'settings.banks', icon: 'bank' },
      { id: 'categories', labelKey: 'settings.categories', icon: 'tag' },
    ],
  },
  {
    labelKey: 'settings.app',
    items: [
      { id: 'appearance', labelKey: 'settings.appearance', icon: 'monitor' },
      { id: 'language', labelKey: 'settings.language_dates', icon: 'calendar' },
      { id: 'notifications', labelKey: 'notifications.settings.section', icon: 'bell' },
    ],
  },
  {
    labelKey: 'settings.system',
    items: [
      { id: 'data', labelKey: 'settings.data', icon: 'folder' },
      { id: 'help', labelKey: 'settings.help_about', icon: 'info' },
    ],
  },
]
