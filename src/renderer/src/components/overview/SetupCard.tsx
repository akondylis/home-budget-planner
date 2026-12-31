import { useTranslation } from 'react-i18next'
import { Icon, type IconName } from '../shell/icons'
import { Button, ListCard } from '../ui'
import { SETUP_KEYS, type SetupKey } from '../../lib/overview'

const ICONS: Record<SetupKey, IconName> = { members: 'users', accounts: 'bank', categories: 'tag', budget: 'target' }

export interface SetupCardProps {
  done: Record<SetupKey, boolean>
  onGo: (step: SetupKey) => void
}

/** First run: the four steps, each ticked from real data */
export function SetupCard({ done, onGo }: SetupCardProps) {
  const { t } = useTranslation()
  return (
    <ListCard className="p-6">
      <h2 className="section-title">{t('overview.setup_title')}</h2>
      <p className="mt-1 text-sm text-fg-muted">{t('overview.setup_intro')}</p>
      <ol className="mt-4 space-y-3">
        {SETUP_KEYS.map((key, index) => (
          <li key={key} className="flex items-start gap-3">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${done[key] ? 'bg-success text-success-fg' : 'bg-accent/10 text-accent'}`}
            >
              <Icon name={done[key] ? 'check' : ICONS[key]} size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-fg">
                {index + 1}. {t(`overview.setup.${key}`)}
                {done[key] && <span className="sr-only"> ({t('overview.setup_done')})</span>}
              </div>
              <div className="text-xs text-gray-500">{t(`overview.setup.${key}_${done[key] ? 'done' : 'hint'}`)}</div>
            </div>
            <Button size="sm" variant="ghost" icon="arrow-right" onClick={() => onGo(key)}>
              {t(`overview.setup.${key}_go`)}
            </Button>
          </li>
        ))}
      </ol>
    </ListCard>
  )
}
