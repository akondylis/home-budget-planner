import { useTranslation } from 'react-i18next'
import { Field, Segmented, Select } from '../ui'
import { SettingsCard } from './SettingsCard'
import { useUiStore } from '../../store/ui'
import { changeLanguage } from '../../lib/ui-actions'
import { DATE_FORMATS, formatDate, type DateFormat } from '../../lib/date-format'
import type { WeekStart } from '../../../../shared/calendar-grid'
import type { AppLanguage } from '../../types'

/** Settings → Language & dates: app language, date format, first day of the week */
export function LanguageSettings() {
  const { t, i18n } = useTranslation()
  const dateFormat = useUiStore(s => s.dateFormat)
  const weekStartsOn = useUiStore(s => s.weekStartsOn)
  const sample = new Date(new Date().getFullYear(), 2, 25)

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


  return (
    <SettingsCard title={t('settings.language_dates')}>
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
    </SettingsCard>
  )
}
