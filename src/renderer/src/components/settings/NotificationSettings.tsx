import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Field, Segmented, Select } from '../ui'
import { SettingsCard } from './SettingsCard'
import { LEAD_DAY_CHOICES, NOTIFY_LEAD_DAYS_DEFAULT, type NotificationSettings as Settings } from '../../../../shared/notifications'
import { leadDaysLabel } from '../../lib/notifications'
import { useNotificationsStore } from '../../store/notifications'

const DEFAULTS: Settings = { leadDays: NOTIFY_LEAD_DAYS_DEFAULT, toasts: true }

/** Settings → Notifications: how early to remind, and Windows pop-ups */
export function NotificationSettings() {
  const { t } = useTranslation()
  // null until the saved values arrive, so the defaults never flash as if they were chosen
  const [notify, setNotify] = useState<Settings | null>(null)

  useEffect(() => {
    window.api.getSettings().then(s => {
      setNotify(s ? { leadDays: s.notifyLeadDays, toasts: s.notifyToasts } : DEFAULTS)
    }).catch(err => {
      console.error('[settings] load failed:', err)
      setNotify(DEFAULTS)
    })
  }, [])

  async function changeNotify(next: Settings) {
    const before = notify
    setNotify(next)
    try {
      await window.api.setNotificationSettings(next)
      void useNotificationsStore.getState().refresh()
    } catch (err) {
      console.error('[settings] notifications save failed:', err)
      setNotify(before)
    }
  }

  if (!notify) return null

  return (
    <SettingsCard title={t('notifications.settings.section')}>
      <Field label={t('notifications.settings.lead')} htmlFor="notify-lead" hint={t('notifications.settings.lead_hint')}>
        <Select
          id="notify-lead"
          value={String(notify.leadDays)}
          onChange={e => void changeNotify({ ...notify, leadDays: Number(e.target.value) })}
          className="w-64"
        >
          {LEAD_DAY_CHOICES.map(d => <option key={d} value={d}>{leadDaysLabel(d, t)}</option>)}
        </Select>
      </Field>
      <Field label={t('notifications.settings.toasts')} hint={t('notifications.settings.toasts_hint')}>
        <Segmented<'on' | 'off'>
          label={t('notifications.settings.toasts')}
          value={notify.toasts ? 'on' : 'off'}
          onChange={v => void changeNotify({ ...notify, toasts: v === 'on' })}
          options={[
            { value: 'on', label: t('notifications.settings.toasts_on'), icon: 'bell' },
            { value: 'off', label: t('notifications.settings.toasts_off') },
          ]}
        />
      </Field>
    </SettingsCard>
  )
}
