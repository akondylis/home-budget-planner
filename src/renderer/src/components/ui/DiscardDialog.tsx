import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from './ConfirmDialog'

export interface DiscardDialogProps {
  onDiscard: () => void
  onKeep: () => void
}

/** Asked before a form with changes closes; Escape keeps editing */
export function DiscardDialog({ onDiscard, onKeep }: DiscardDialogProps) {
  const { t } = useTranslation()
  return (
    <ConfirmDialog
      title={t('common.discard_title')}
      message={t('common.discard_message')}
      cancelLabel={t('common.keep_editing')}
      cancelIcon="pencil"
      confirmLabel={t('common.discard')}
      tone="danger"
      onConfirm={onDiscard}
      onCancel={onKeep}
    />
  )
}
