import { ipcMain } from 'electron'
import {
  chooseBackupFolder,
  clearBackupFolder,
  createBackup,
  getBackupOverview,
  openBackupFolder,
  pickBackupFile,
  previewBackup,
  restoreBackup,
} from '../services/backups'

export function registerBackupHandlers(): void {
  ipcMain.handle('backup:list', () => getBackupOverview())

  /** Throws: 'BACKUP_WRITE_FAILED', 'BACKUP_SOURCE_DAMAGED' */
  ipcMain.handle('backup:create', async () => { await createBackup('manual') })

  /** Throws: 'BACKUP_SAME_FOLDER', 'BACKUP_FOLDER_NOT_WRITABLE', and as backup:create */
  ipcMain.handle('backup:chooseFolder', (_e, title: unknown) => chooseBackupFolder(title))

  ipcMain.handle('backup:clearFolder', () => clearBackupFolder())

  /** Throws: 'INVALID_INPUT', 'BACKUP_FOLDER_MISSING' */
  ipcMain.handle('backup:openFolder', (_e, place: unknown) => openBackupFolder(place))

  ipcMain.handle('backup:pickFile', (_e, labels: unknown) => pickBackupFile(labels))

  /** Throws: 'BACKUP_NOT_FOUND', 'BACKUP_UNREADABLE', 'BACKUP_CHECK_FAILED', 'BACKUP_NOT_HOME_BUDGET', 'BACKUP_NEWER_THAN_APP' */
  ipcMain.handle('backup:preview', (_e, id: unknown) => previewBackup(id))

  /** Restarts the app. Throws: as backup:preview */
  ipcMain.handle('backup:restore', (_e, id: unknown) => restoreBackup(id))
}
