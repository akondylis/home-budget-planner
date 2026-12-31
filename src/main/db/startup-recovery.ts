/**
 * A database that will not open (damaged file): offer the newest backup that passes its checks,
 * before anything else touches the file. Bilingual, because the language setting is in that database.
 */
import { dirname, join } from 'path'
import { dialog } from 'electron'
import { formatDateTime } from '../../shared/date-format'
import type { BackupKind } from '../../shared/backups'
import { isDatabaseDamaged, listBackupFiles, stageBackup } from './backup-files'
import { getMigrationsDir } from './migrate'
import { readBundledMigrations } from './migration-runner'
import { applyStagedRestore, commitStagedRestore, type AppliedRestore } from './restore'

/**
 * Checks the newest copies first and leaves the first good one at `target`; `found` is null when there is none.
 * `blocked`: a copy that would have come first could not be checked for now (disk full, file in use).
 * `pre-restore` copies come last: they hold the data the user chose to leave behind.
 */
export function stageNewestGoodBackup(dirs: string[], target: string, migrationsDir: string): { found: { at: Date; kind: BackupKind } | null; blocked: boolean } {
  const left = (kind: BackupKind) => Number(kind === 'pre-restore')
  const bundled = readBundledMigrations(migrationsDir)
  const files = dirs
    .flatMap(dir => listBackupFiles(dir).map(f => ({ ...f, path: join(dir, f.name) })))
    .sort((a, b) => left(a.kind) - left(b.kind) || b.at.getTime() - a.at.getTime())
  let blocked = false
  for (const f of files) {
    try {
      stageBackup(f.path, target, bundled)
      return { found: { at: f.at, kind: f.kind }, blocked }
    } catch (err) {
      // Damaged too, or from a newer version: try the one before it
      if (err instanceof Error && err.message === 'BACKUP_CHECK_FAILED') blocked = true
    }
  }
  return { found: null, blocked }
}

/**
 * Returns 'ok' when the database is sound (or new), the restore's outcome when the user took the
 * backup, or 'quit'. Nothing is changed without the user's answer.
 */
export function recoverDamagedDatabase(dbFile: string, backupsDir: string, extraFolder: string | null): 'ok' | 'quit' | AppliedRestore {
  if (!isDatabaseDamaged(dbFile)) return 'ok'
  console.error('[STARTUP] The database is damaged:', dbFile)

  const target = join(dirname(dbFile), 'restore-check.db')
  const { found, blocked } = stageNewestGoodBackup(extraFolder ? [backupsDir, extraFolder] : [backupsDir], target, getMigrationsDir())
  if (!found && blocked) {
    dialog.showErrorBox(
      'Home Budget',
      `Το αρχείο δεδομένων έχει καταστραφεί και τα αντίγραφα ασφαλείας δεν μπόρεσαν να ελεγχθούν. Τίποτα δεν άλλαξε.\nΕλευθερώστε χώρο στον δίσκο, κλείστε προγράμματα που ίσως τα χρησιμοποιούν και ανοίξτε ξανά την εφαρμογή.\n\n` +
      `The data file is damaged and the backups could not be checked. Nothing was changed.\nFree some space on the disk, close programs that may be using them and open the app again.\n\n${dbFile}\n${backupsDir}`,
    )
    return 'quit'
  }
  if (!found) {
    dialog.showErrorBox(
      'Home Budget',
      `Το αρχείο δεδομένων έχει καταστραφεί και δεν βρέθηκε αντίγραφο ασφαλείας που να ανοίγει. Το αρχείο δεν άλλαξε.\nΑν έχετε αντίγραφο αλλού, αντιγράψτε το μέσα στον φάκελο backups και ανοίξτε ξανά την εφαρμογή.\n\n` +
      `The data file is damaged and no backup that opens was found. The file was not changed.\nIf you have a backup elsewhere, copy it into the backups folder and open the app again.\n\n${dbFile}\n${backupsDir}`,
    )
    return 'quit'
  }

  const { at, kind } = found
  const when = formatDateTime(at)
  const [leftEl, leftEn] = kind === 'pre-restore'
    ? [' Έχει τα δεδομένα που είχατε πριν από μια επαναφορά.', ' It holds the data you had before a restore.']
    : ['', '']
  const [blockedEl, blockedEn] = blocked
    ? ['\n\nΈνα άλλο αντίγραφο δεν μπόρεσε να ελεγχθεί τώρα (γεμάτος δίσκος ή αρχείο σε χρήση). Για να το δοκιμάσετε πρώτα, επιλέξτε Έξοδος και ανοίξτε ξανά την εφαρμογή.',
      '\n\nAnother backup could not be checked just now (disk full or file in use). To try it first, choose Quit and open the app again.']
    : ['', '']
  const choice = dialog.showMessageBoxSync({
    type: 'error',
    title: 'Home Budget',
    message: 'Το αρχείο δεδομένων έχει καταστραφεί\nThe data file is damaged',
    detail:
      `Υπάρχει αντίγραφο ασφαλείας από ${when}.${leftEl} Ό,τι γράφτηκε μετά δεν θα υπάρχει. Το κατεστραμμένο αρχείο κρατιέται.${blockedEl}\n\n` +
      `There is a backup from ${when}.${leftEn} Anything entered later will be missing. The damaged file is kept.${blockedEn}`,
    buttons: ['Επαναφορά · Restore', 'Έξοδος · Quit'],
    defaultId: 0,
    cancelId: 1,
    noLink: true,
  })
  if (choice !== 0) return 'quit'
  commitStagedRestore(dbFile, target, at.toISOString())
  const applied = applyStagedRestore(dbFile, backupsDir, new Date(), true)
  if (applied?.outcome.ok) return applied
  dialog.showErrorBox(
    'Home Budget',
    `Η επαναφορά δεν ολοκληρώθηκε. Το αρχείο δεδομένων δεν άλλαξε. Ελέγξτε τον ελεύθερο χώρο και ανοίξτε ξανά την εφαρμογή.\n\n` +
    `The restore could not finish. The data file was not changed. Check the free space and open the app again.\n\n${dbFile}`,
  )
  return 'quit'
}
