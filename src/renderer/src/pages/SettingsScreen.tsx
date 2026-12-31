import { useTranslation } from 'react-i18next'
import { PageHeader } from '../components/ui'
import { HouseholdSection } from '../components/members/HouseholdSection'
import { BanksSection } from '../components/banks/BanksSection'
import { SettingsNav } from '../components/settings/SettingsNav'
import { CategoriesSettings } from '../components/settings/CategoriesSettings'
import { AppearanceSettings } from '../components/settings/AppearanceSettings'
import { LanguageSettings } from '../components/settings/LanguageSettings'
import { NotificationSettings } from '../components/settings/NotificationSettings'
import { DataSettings } from '../components/settings/DataSettings'
import { HelpSettings } from '../components/settings/HelpSettings'
import { useUiStore } from '../store/ui'
import type { SettingsSection } from '../lib/settings-sections'

export interface SettingsScreenProps {
  onManageCategories: () => void
}

/** A menu of sections, one shown at a time; links from elsewhere open the section they mean */
export function SettingsScreen({ onManageCategories }: SettingsScreenProps) {
  const { t } = useTranslation()
  const section = useUiStore(s => s.settingsSection)

  function renderSection(id: SettingsSection) {
    switch (id) {
      case 'parents': return <HouseholdSection />
      case 'banks': return <BanksSection />
      case 'categories': return <CategoriesSettings onManage={onManageCategories} />
      case 'appearance': return <AppearanceSettings />
      case 'language': return <LanguageSettings />
      case 'notifications': return <NotificationSettings />
      case 'data': return <DataSettings />
      case 'help': return <HelpSettings />
    }
  }

  return (
    <div className="page">
      <PageHeader title={t('settings.title')} />
      <div className="flex gap-6">
        <SettingsNav section={section} onSelect={id => useUiStore.getState().setSettingsSection(id)} />
        <div className="min-w-0 max-w-3xl flex-1">{renderSection(section)}</div>
      </div>
    </div>
  )
}
