import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Field } from '../ui'
import { BackupSettings } from './BackupSettings'
import { SettingsCard } from './SettingsCard'

/** Settings → Data: the backups, and where the household's data is kept on this PC */
export function DataSettings() {
  const { t } = useTranslation()
  const [info, setInfo] = useState({ dataDir: '', portable: false })

  useEffect(() => {
    window.api.getAppInfo().then(setInfo).catch(err => console.error('[settings] app info failed:', err))
  }, [])

  return (
    <div className="space-y-6">
      <BackupSettings />
      <SettingsCard title={t('settings.data')}>
        <Field label={t('settings.data_folder')} hint={
            // A path has no spaces to wrap at
            <span className="break-all">{info.portable ? `${info.dataDir} · ${t('portable.data_hint')}` : info.dataDir}</span>
          }>
          <Button icon="folder" onClick={() => window.api.openDataDir()}>
            {t('settings.open_data_folder')}
          </Button>
        </Field>
      </SettingsCard>
    </div>
  )
}
