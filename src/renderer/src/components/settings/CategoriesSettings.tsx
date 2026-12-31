import { useTranslation } from 'react-i18next'
import { Button, Field } from '../ui'
import { SettingsCard } from './SettingsCard'

/** Settings → Categories: the way to the Categories page, rules included */
export function CategoriesSettings({ onManage }: { onManage: () => void }) {
  const { t } = useTranslation()
  return (
    <SettingsCard title={t('settings.categories')}>
      <Field label={t('categories.title')} hint={t('settings.categories_hint')}>
        <Button icon="tag" onClick={onManage}>{t('categories.manage')}</Button>
      </Field>
    </SettingsCard>
  )
}
