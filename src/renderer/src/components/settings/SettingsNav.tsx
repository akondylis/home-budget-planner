import { useTranslation } from 'react-i18next'
import { Icon } from '../shell/icons'
import { cx } from '../ui'
import { SETTINGS_GROUPS, type SettingsSection } from '../../lib/settings-sections'

export interface SettingsNavProps {
  section: SettingsSection
  onSelect: (section: SettingsSection) => void
}

/** The menu beside a Settings section; stays in sight while a long section scrolls */
export function SettingsNav({ section, onSelect }: SettingsNavProps) {
  const { t } = useTranslation()
  return (
    <nav aria-label={t('settings.nav_label')} className="sticky top-0 w-52 shrink-0 space-y-4 self-start">
      {SETTINGS_GROUPS.map(group => (
        <div key={group.labelKey} role="group" aria-label={t(group.labelKey)} className="space-y-1">
          <div aria-hidden="true" className="px-2.5 text-xs font-medium text-fg-muted">{t(group.labelKey)}</div>
          {group.items.map(item => {
            const active = item.id === section
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'true' : undefined}
                onClick={() => onSelect(item.id)}
                className={cx(
                  'flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors',
                  active ? 'bg-accent/10 font-medium text-accent' : 'text-fg-muted hover:bg-gray-100 hover:text-fg',
                )}
              >
                <Icon name={item.icon} size={16} className="shrink-0" />
                {t(item.labelKey)}
              </button>
            )
          })}
        </div>
      ))}
    </nav>
  )
}
