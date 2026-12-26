import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Field, ListCard, PageHeader, Segmented, Select } from '../components/ui'
import { HouseholdSection } from '../components/members/HouseholdSection'
import { BanksSection } from '../components/banks/BanksSection'
import { useUiStore, type SidebarPosition, type ThemeMode } from '../store/ui'
import { changeLanguage, changeSidebarPosition, changeTheme } from '../lib/ui-actions'
import { DATE_FORMATS, formatDate, type DateFormat } from '../lib/date-format'
import type { WeekStart } from '../../../shared/calendar-grid'
import type { AppLanguage } from '../types'
import { LEAD_DAY_CHOICES, NOTIFY_LEAD_DAYS_DEFAULT, type NotificationSettings } from '../../../shared/notifications'
import { leadDaysLabel } from '../lib/notifications'
import { useNotificationsStore } from '../store/notifications'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <ListCard className="p-6">
      <h2 className="mb-4 section-title">{title}</h2>
      <div className="space-y-5">{children}</div>
    </ListCard>
  )
}

export interface SettingsScreenProps {
  onManageCategories: () => void
}

export function SettingsScreen({ onManageCategories }: SettingsScreenProps) {
  const { t, i18n } = useTranslation()
  const [portable, setPortable] = useState(false)
  const theme = useUiStore(s => s.theme)
  const sidebarPosition = useUiStore(s => s.sidebarPosition)
  const dateFormat = useUiStore(s => s.dateFormat)
  const weekStartsOn = useUiStore(s => s.weekStartsOn)
  const [dataDir, setDataDir] = useState('')
  const [notify, setNotify] = useState<NotificationSettings>({ leadDays: NOTIFY_LEAD_DAYS_DEFAULT, toasts: true })

  useEffect(() => {
    window.api.getAppInfo().then(info => {
      setDataDir(info.dataDir)
      setPortable(info.portable)
    }).catch(() => setDataDir(''))
  }, [])

  useEffect(() => {
    window.api.getSettings().then(s => {
      if (s) setNotify({ leadDays: s.notifyLeadDays, toasts: s.notifyToasts })
    }).catch(err => console.error('[settings] load failed:', err))
  }, [])

  async function changeNotify(next: NotificationSettings) {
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

  async function changeDateFormat(format: DateFormat) {
    useUiStore.getState().setDateFormat(format)
    await window.api.setDateFormat(format)
  }

  async function changeWeekStart(day: WeekStart) {
    const before = useUiStore.getState().weekStartsOn
    useUiStore.getState().setWeekStartsOn(day)
    try {
      await window.api.setWeekStart(day)
    } catch (err) {
      console.error('[settings] week start save failed:', err)
      useUiStore.getState().setWeekStartsOn(before)
    }
  }

  const sample = new Date(new Date().getFullYear(), 2, 25)

  return (
    <div className="page">
      <PageHeader title={t('settings.title')} />
      <div className="max-w-3xl space-y-4">

      <HouseholdSection />

      <BanksSection />

      <Section title={t('settings.categories')}>
        <Field label={t('categories.title')} hint={t('settings.categories_hint')}>
          <Button icon="tag" onClick={onManageCategories}>{t('categories.manage')}</Button>
        </Field>
      </Section>

      <Section title={t('settings.appearance')}>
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
      </Section>

      <Section title={t('settings.language')}>
        <Field label={t('settings.language')}>
          <Segmented<AppLanguage>
            label={t('settings.language')}
            value={i18n.language === 'en' ? 'en' : 'el'}
            onChange={changeLanguage}
            options={[
              { value: 'el', label: 'Ελληνικά' },
              { value: 'en', label: 'English' },
            ]}
          />
        </Field>
        <Field label={t('settings.date_format')} htmlFor="date-format" hint={t('settings.date_format_hint')}>
          <Select
            id="date-format"
            value={dateFormat}
            onChange={e => changeDateFormat(e.target.value as DateFormat)}
            className="w-64"
          >
            {DATE_FORMATS.map(f => (
              <option key={f} value={f}>{formatDate(sample, f)}</option>
            ))}
          </Select>
        </Field>
        <Field label={t('settings.week_start')} hint={t('settings.week_start_hint')}>
          <Segmented<'1' | '0'>
            label={t('settings.week_start')}
            value={weekStartsOn === 0 ? '0' : '1'}
            onChange={v => void changeWeekStart(v === '0' ? 0 : 1)}
            options={[
              { value: '1', label: t('settings.week_start_monday') },
              { value: '0', label: t('settings.week_start_sunday') },
            ]}
          />
        </Field>
      </Section>

      <Section title={t('notifications.settings.section')}>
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
      </Section>

      <Section title={t('settings.help')}>
        <Field label={t('tour.take')} hint={t('settings.tour_hint')}>
          <Button icon="flag" onClick={() => useUiStore.getState().startTour()}>
            {t('tour.take')}
          </Button>
        </Field>
      </Section>

      <Section title={t('settings.about')}>
        <div className="flex items-center gap-2 text-sm text-fg-muted">
          {t('app.title')} · {t('settings.version', { version: __APP_VERSION__ })}
          {portable && <Badge tone="info" icon="usb" title={t('portable.badge_hint')}>{t('portable.badge')}</Badge>}
        </div>
        <Field label={t('settings.data_folder')} hint={portable ? `${dataDir} · ${t('portable.data_hint')}` : dataDir}>
          <Button icon="folder" onClick={() => window.api.openDataDir()}>
            {t('settings.open_data_folder')}
          </Button>
        </Field>
      </Section>
      </div>
    </div>
  )
}
