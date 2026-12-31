import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Field } from '../ui'
import { SettingsCard } from './SettingsCard'
import { useUiStore } from '../../store/ui'

/** Settings → Help & about: the app tour, the version and the edition */
export function HelpSettings() {
  const { t } = useTranslation()
  const [portable, setPortable] = useState(false)

  useEffect(() => {
    window.api.getAppInfo().then(info => setPortable(info.portable)).catch(err => console.error('[settings] app info failed:', err))
  }, [])

  return (
    <SettingsCard title={t('settings.help_about')}>
      <Field label={t('tour.take')} hint={t('settings.tour_hint')}>
        <Button icon="flag" onClick={() => useUiStore.getState().startTour()}>{t('tour.take')}</Button>
      </Field>
      <div className="flex items-center gap-2 text-sm text-fg-muted">
        {t('app.title')} · {t('settings.version', { version: __APP_VERSION__ })}
        {portable && <Badge tone="info" icon="usb" title={t('portable.badge_hint')}>{t('portable.badge')}</Badge>}
      </div>
    </SettingsCard>
  )
}
