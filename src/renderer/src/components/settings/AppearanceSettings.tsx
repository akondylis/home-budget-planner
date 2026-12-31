import { useTranslation } from 'react-i18next'
import { Field, Segmented } from '../ui'
import { SettingsCard } from './SettingsCard'
import { useUiStore, type SidebarPosition, type ThemeMode } from '../../store/ui'
import { changeSidebarPosition, changeTheme } from '../../lib/ui-actions'

/** Settings → Appearance: theme and the sidebar's side */
export function AppearanceSettings() {
  const { t } = useTranslation()
  const theme = useUiStore(s => s.theme)
  const sidebarPosition = useUiStore(s => s.sidebarPosition)

  return (
    <SettingsCard title={t('settings.appearance')}>
      <Field label={t('appearance.theme')}>
        <Segmented<ThemeMode>
          label={t('appearance.theme')}
          value={theme}
          onChange={changeTheme}
          options={[
            { value: 'light', label: t('appearance.theme_light'), icon: 'sun' },
            { value: 'dark', label: t('appearance.theme_dark'), icon: 'moon' },
            { value: 'system', label: t('appearance.theme_system'), icon: 'monitor' },
          ]}
        />
      </Field>
      <Field label={t('appearance.sidebar_side')}>
        <Segmented<SidebarPosition>
          label={t('appearance.sidebar_side')}
          value={sidebarPosition}
          onChange={changeSidebarPosition}
          options={[
            { value: 'left', label: t('appearance.left') },
            { value: 'right', label: t('appearance.right') },
          ]}
        />
      </Field>
    </SettingsCard>
  )
}
