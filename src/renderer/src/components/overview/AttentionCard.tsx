import { useTranslation } from 'react-i18next'
import { Icon, type IconName } from '../shell/icons'
import { ListCard, cx } from '../ui'

export interface AttentionItem {
  id: string
  icon: IconName
  text: string
  /** Names, amounts or the next step */
  detail?: string
  /** Changes the month's figures; the others are suggestions */
  urgent?: boolean
  onOpen: () => void
}

/** What waits for the parents, most urgent first; each row opens the place that settles it */
export function AttentionCard({ items }: { items: AttentionItem[] }) {
  const { t } = useTranslation()
  return (
    <ListCard className="min-w-0">
      <h2 className="flex min-h-14 items-center px-5 section-title">{t('overview.attention')}</h2>
      {items.length === 0 ? (
        <p className="flex items-center gap-2 border-t border-line px-5 py-3 text-sm text-fg-muted">
          <Icon name="check" size={16} className="shrink-0 text-success-fg" />
          {t('overview.attention_none')}
        </p>
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {items.map(item => (
            <li key={item.id}>
              <button type="button" onClick={item.onOpen} className="flex w-full items-center gap-3 px-5 py-2.5 text-left hover:bg-surface-hover">
                <Icon name={item.icon} size={16} className={cx('shrink-0', item.urgent ? 'text-amber-700' : 'text-fg-muted')} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-fg">{item.text}</span>
                  {item.detail && <span className="block text-xs text-fg-muted">{item.detail}</span>}
                </span>
                <Icon name="chevron-right" size={16} className="shrink-0 text-fg-muted" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </ListCard>
  )
}
