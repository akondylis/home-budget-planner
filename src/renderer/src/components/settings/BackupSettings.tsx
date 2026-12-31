import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Banner, Button, ConfirmDialog, Field, MetaLine, Spinner } from '../ui'
import { SettingsCard } from './SettingsCard'
import { useNotificationsStore } from '../../store/notifications'
import { formatDateTime } from '../../lib/date-format'
import { ipcErrorMessage } from '../../lib/ipc-errors'
import { BACKUPS_SHOWN, formatFileSize, lastBackupAt } from '../../lib/backups'
import type { BackupOverview, BackupPreview } from '../../../../shared/backups'

type Busy = 'create' | 'folder' | 'restore' | `preview:${string}`

/** Settings → Data: when the last backup was made, a second folder for them, and going back to one */
export function BackupSettings() {
  const { t, i18n } = useTranslation()
  // null = still loading
  const [data, setData] = useState<BackupOverview | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [busy, setBusy] = useState<Busy | null>(null)
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null)
  const [showAll, setShowAll] = useState(false)
  const [confirming, setConfirming] = useState<BackupPreview | null>(null)

  const load = useCallback(async () => {
    try {
      const next = await window.api.listBackups()
      setData(next)
      setLoadFailed(false)
      return next
    } catch (err) {
      console.error('[backups] load failed:', err)
      setLoadFailed(true)
      return null
    }
  }, [])

  useEffect(() => { void load() }, [load])

  /** One action at a time; the list and the bell are re-read after it, also when it failed */
  async function run(kind: Busy, action: () => Promise<((next: BackupOverview | null) => string | null) | null>) {
    if (busy) return
    setBusy(kind)
    setMessage(null)
    let done: Awaited<ReturnType<typeof action>> = null
    let error: string | null = null
    try {
      done = await action()
    } catch (err) {
      error = ipcErrorMessage(err, t)
    }
    const next = await load()
    const success = done?.(next) ?? null
    if (error) setMessage({ tone: 'danger', text: error })
    else if (success) setMessage({ tone: 'success', text: success })
    void useNotificationsStore.getState().refresh()
    setBusy(null)
  }

  const create = () => run('create', async () => {
    await window.api.createBackup()
    return () => t('backups.created')
  })

  const chooseFolder = () => run('folder', async () => {
    const chosen = await window.api.chooseBackupFolder(t('backups.folder_dialog'))
    // A copy that did not reach the folder is told by its own warning
    return chosen ? next => (next && !next.extraFailing ? t('backups.folder_set_copied') : null) : null
  })

  const stopFolder = () => run('folder', async () => {
    await window.api.clearBackupFolder()
    return () => t('backups.folder_stopped')
  })

  const openFolder = (place: 'local' | 'extra') => run('folder', async () => {
    await window.api.openBackupFolder(place)
    return null
  })

  const preview = (id: string) => run(`preview:${id}`, async () => {
    setConfirming(await window.api.previewBackup(id))
    return null
  })

  const previewFile = () => run('preview:file', async () => {
    const file = await window.api.pickBackupFile({ title: t('backups.from_file'), filterName: t('backups.file_filter') })
    if (file) setConfirming(await window.api.previewBackup(file.id))
    return null
  })

  async function restore(id: string) {
    setBusy('restore')
    setMessage(null)
    try {
      // The app closes from here; the dialog stays busy until it does
      await window.api.restoreBackup(id)
    } catch (err) {
      setConfirming(null)
      setMessage({ tone: 'danger', text: ipcErrorMessage(err, t) })
      setBusy(null)
    }
  }

  if (!data) {
    return (
      <SettingsCard title={t('backups.title')}>
        {loadFailed
          ? <Banner tone="danger" action={<Button size="sm" onClick={() => void load()}>{t('backups.retry')}</Button>}>{t('backups.load_failed')}</Banner>
          : <Spinner />}
      </SettingsCard>
    )
  }

  // A check opens a dialog that gives focus back to its button, and a disabled button can't take it
  const locked = busy !== null && !busy.startsWith('preview:')
  const last = lastBackupAt(data.items)
  const items = showAll ? data.items : data.items.slice(0, BACKUPS_SHOWN)
  const { restored } = data

  return (
    <SettingsCard title={t('backups.title')}>
      {restored && (restored.ok ? (
        <Banner tone="success" title={restored.at ? t('backups.restored', { date: formatDateTime(restored.at) }) : t('backups.restored_undated')}>
          {restored.keptAsFile ? t('backups.restored_kept_file') : t('backups.restored_undo')}
        </Banner>
      ) : (
        <Banner tone="danger">{t('backups.restore_failed')}</Banner>
      ))}
      {data.localError && (
        <Banner tone="danger" title={t('backups.local_failed')}>
          {t(`error.${data.localError}`, { defaultValue: t('error.UNKNOWN') })}
        </Banner>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72">
          <p className="text-base font-semibold text-fg">{last ? t('backups.last', { date: formatDateTime(last) }) : t('backups.none')}</p>
          <p className="mt-1 text-sm text-fg-muted">{last ? t('backups.intro') : t('backups.none_hint')}</p>
        </div>
        <Button variant="primary" icon="archive" className="shrink-0" onClick={() => void create()} loading={busy === 'create'} disabled={locked}>
          {t('backups.create')}
        </Button>
      </div>
      {message && <Banner tone={message.tone}>{message.text}</Banner>}

      <Field label={t('backups.folder')} hint={data.folder ? <span className="break-all">{data.folder}</span> : t('backups.folder_hint_none')}>
        <div className="flex flex-wrap gap-2">
          <Button icon="folder" onClick={() => void chooseFolder()} disabled={locked}>
            {data.folder ? t('backups.folder_change') : t('backups.folder_choose')}
          </Button>
          {data.folder && (
            <>
              {data.folderAvailable && (
                <Button variant="ghost" icon="external-link" onClick={() => void openFolder('extra')} disabled={locked}>{t('backups.open_folder')}</Button>
              )}
              <Button variant="ghost" icon="close" onClick={() => void stopFolder()} disabled={locked}>{t('backups.folder_stop')}</Button>
            </>
          )}
        </div>
      </Field>
      {data.folder && (!data.folderAvailable || data.extraFailing) && (
        <Banner tone="warning">{data.folderAvailable ? t('backups.folder_failing') : t('backups.folder_away')}</Banner>
      )}

      {data.items.length > 0 && (
        <section aria-label={t('backups.list')}>
          <h3 className="section-label mb-1">{t('backups.list')}</h3>
          <ul className="divide-y divide-line rounded-lg border border-line">
            {items.map(b => (
              <li key={b.id} className="flex items-center gap-3 px-4 py-2">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium tabular-nums text-fg">{formatDateTime(b.at)}</div>
                  <MetaLine parts={[t(`backups.kind.${b.kind}`), formatFileSize(b.sizeBytes, i18n.language), !b.places.includes('local') && t('backups.only_extra')]} />
                </div>
                <Button
                  size="sm"
                  icon={busy === `preview:${b.id}` ? 'spinner' : 'undo'}
                  aria-label={t('backups.restore_of', { date: formatDateTime(b.at) })}
                  onClick={() => void preview(b.id)}
                  aria-busy={busy === `preview:${b.id}` || undefined}
                  disabled={locked}
                >
                  {t('backups.restore')}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="flex flex-wrap gap-2">
        {data.items.length > BACKUPS_SHOWN && (
          <Button variant="ghost" size="sm" icon="chevron-down" onClick={() => setShowAll(s => !s)} aria-expanded={showAll}>
            {showAll ? t('backups.show_less') : t('backups.show_all', { count: data.items.length })}
          </Button>
        )}
        <Button variant="ghost" size="sm" icon={busy === 'preview:file' ? 'spinner' : 'file-text'} onClick={() => void previewFile()} aria-busy={busy === 'preview:file' || undefined} disabled={locked}>
          {t('backups.from_file')}
        </Button>
        {data.items.length > 0 && (
          <Button variant="ghost" size="sm" icon="external-link" onClick={() => void openFolder('local')} disabled={locked}>
            {t('backups.open_folder')}
          </Button>
        )}
      </div>

      {confirming && (
        <ConfirmDialog
          title={t('backups.confirm_title', { date: formatDateTime(confirming.at) })}
          message={
            <div className="space-y-3">
              <p>
                {t('backups.confirm_backup', { count: confirming.transactions })} {t('backups.confirm_current', { count: confirming.currentTransactions })}
              </p>
              <p>{t('backups.confirm_loss')}</p>
              <p>{t('backups.confirm_safe')}</p>
            </div>
          }
          confirmLabel={t('backups.confirm_button')}
          confirmIcon="undo"
          tone="warning"
          loading={busy === 'restore'}
          onConfirm={() => void restore(confirming.id)}
          onCancel={() => setConfirming(null)}
        />
      )}
    </SettingsCard>
  )
}
