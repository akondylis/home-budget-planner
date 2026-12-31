import { app, BrowserWindow, dialog, Menu, shell } from 'electron'
import { join } from 'path'
import { registerWindowHandlers, windowChrome } from './ipc/window'
import { dbPath } from './db/db-path'
import { MigrationError } from './db/migration-runner'
import { isDataDirWritable, isPortable } from './user-data'
import type { RestoreOutcome } from '../shared/backups'

let prismaInstance: { $disconnect: () => Promise<void> } | null = null
let mainWindowRef: BrowserWindow | null = null
let endSession: (() => Promise<void>) | null = null
let sqliteInstance: { pragma: (s: string) => unknown; close: () => void } | null = null

/**
 * The window has no visible menu, but Electron's default one still binds Ctrl+W
 * (close window) and its own zoom. Keep only edit, reload, devtools and
 * fullscreen; the renderer owns zoom.
 */
function setAppMenu(): void {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: 'editMenu' },
    { label: 'View', submenu: [{ role: 'reload' }, { role: 'forceReload' }, { role: 'toggleDevTools' }, { role: 'togglefullscreen' }] },
  ]))
}

// Frameless window: the renderer draws the titlebar (drag region) and Windows
// keeps its native caption buttons via titleBarOverlay, recoloured per theme.
function createMainWindow(): BrowserWindow {
  const { backgroundColor, overlay } = windowChrome()
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    show: false,
    backgroundColor,
    titleBarStyle: 'hidden',
    ...(process.platform !== 'darwin' ? { titleBarOverlay: overlay } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
    },
  })
  // target="_blank" links open in the system browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  return win
}

/**
 * Shown before quitting when the database could not be brought up to date. A failed migration is
 * rolled back, so the message can promise the data is unchanged. Bilingual: the language setting
 * lives in the database that just failed to open.
 */
function showMigrationError(err: MigrationError, backups: string): void {
  const messages: Record<MigrationError['code'], string> = {
    DB_NEWER_THAN_APP:
      `Τα δεδομένα αποθηκεύτηκαν από νεότερη έκδοση του Home Budget.\nΕγκαταστήστε την τελευταία έκδοση για να τα ανοίξετε. Τα δεδομένα δεν άλλαξαν.\n\n` +
      `This data was saved by a newer version of Home Budget.\nInstall the latest version to open it. The data was not changed.\n\n${dbPath}`,
    BACKUP_FAILED:
      `Δεν γράφτηκε αντίγραφο ασφαλείας, οπότε η ενημέρωση των δεδομένων δεν ξεκίνησε. Τα δεδομένα δεν άλλαξαν.\nΕλέγξτε τον ελεύθερο χώρο και τα δικαιώματα του φακέλου και ανοίξτε ξανά την εφαρμογή:\n${backups}\n\n` +
      `The backup copy could not be written, so the data update did not start. The data was not changed.\nCheck the free space and the folder's permissions, then open the app again.\n\n${err.message}`,
    MIGRATION_FAILED:
      `Η ενημέρωση των δεδομένων απέτυχε και αναιρέθηκε. Τα δεδομένα δεν άλλαξαν.\nΑνοίξτε ξανά την εφαρμογή ή εγκαταστήστε την προηγούμενη έκδοση. Αντίγραφα ασφαλείας:\n${backups}\n\n` +
      `The data update failed and was undone. The data was not changed.\nOpen the app again or install the previous version. Backup copies are in the folder above.\n\n${err.message}`,
  }
  dialog.showErrorBox('Home Budget', messages[err.code])
}

// Windows shows toasts under this id (the installer's appId)
if (process.platform === 'win32') app.setAppUserModelId('com.akondylis.homebudget')

// Portable edition: refuse a read-only stick instead of losing writes. Before the lock below, which
// needs to write there too and would close the app without a word.
const canWrite = !isPortable() || isDataDirWritable(app.getPath('userData'))
if (!canWrite) {
  const dataDir = app.getPath('userData')
  dialog.showErrorBox(
    'Home Budget',
    `Ο φάκελος δεδομένων είναι μόνο για ανάγνωση:\n${dataDir}\n\nΑντιγράψτε τον φάκελο HomeBudget σε μονάδα με δικαίωμα εγγραφής.\n\n` +
    `The data folder is read-only:\n${dataDir}\n\nCopy the HomeBudget folder to a writable drive.`,
  )
  app.exit(1)
}

// One window per data folder: two running copies would write to the same database, and a restore
// could swap the file under the other one. Opening the app again brings the first window forward.
const firstInstance = canWrite && app.requestSingleInstanceLock()
if (canWrite && !firstInstance) app.exit(0)
let reopening = false
app.on('second-instance', () => {
  if (!mainWindowRef) return
  if (mainWindowRef.isDestroyed()) {
    // Opened again while the last backup is being written: start once that is done
    if (!reopening) app.relaunch()
    reopening = true
    return
  }
  if (mainWindowRef.isMinimized()) mainWindowRef.restore()
  mainWindowRef.show()
  mainWindowRef.focus()
})

app.whenReady().then(async () => {
  if (!firstInstance) return
  // A restore chosen in Settings, or offered now for a damaged file, before anything opens the database
  const { runMigrations, backupDir } = await import('./db/migrate')
  const { applyStagedRestore, migrateAfterRestore } = await import('./db/restore')
  const { recoverDamagedDatabase } = await import('./db/startup-recovery')
  const { readBackupState } = await import('./services/backup-state')
  let applied = applyStagedRestore(dbPath, backupDir())
  const recovery = recoverDamagedDatabase(dbPath, backupDir(), readBackupState().folder)
  if (recovery === 'quit') {
    app.exit(1)
    return
  }
  if (recovery !== 'ok') applied = recovery

  // After the damage check, so a broken file never pushes out the good startup copies
  if (isPortable()) {
    const { writeStartupCopy } = await import('./db/startup-backup')
    writeStartupCopy(dbPath)
  }

  // Migrations run before any Prisma connection opens. A restored backup they fail on is swapped out again
  let restored: RestoreOutcome | null
  try {
    restored = migrateAfterRestore(dbPath, applied, () => { runMigrations() })
  } catch (err) {
    if (!(err instanceof MigrationError)) throw err
    console.error('[STARTUP] Database not updated:', err)
    showMigrationError(err, backupDir())
    app.exit(1)
    return
  }

  const { prisma, sqlite } = await import('./db/prisma')
  prismaInstance = prisma
  sqliteInstance = sqlite
  const { applyStoredFormatting } = await import('./services/settings')
  const { registerSettingsHandlers } = await import('./ipc/settings')
  const { registerPdfHandlers } = await import('./ipc/pdf')
  const { registerMemberHandlers } = await import('./ipc/member')
  const { registerInstitutionHandlers } = await import('./ipc/institution')
  const { registerAccountHandlers } = await import('./ipc/account')
  const { registerCategoryHandlers } = await import('./ipc/category')
  const { registerTransactionHandlers } = await import('./ipc/transaction')
  const { registerImportHandlers } = await import('./ipc/import')
  const { registerRuleHandlers } = await import('./ipc/rule')
  const { registerSubscriptionHandlers } = await import('./ipc/subscription')
  const { registerBudgetHandlers } = await import('./ipc/budget')
  const { registerOverviewHandlers } = await import('./ipc/overview')
  const { registerProjectionHandlers } = await import('./ipc/projection')
  const { registerReportHandlers } = await import('./ipc/report')
  const { registerRecurringHandlers } = await import('./ipc/recurring')
  const { registerDebtHandlers } = await import('./ipc/debt')
  const { registerGoalHandlers } = await import('./ipc/goal')
  const { registerNotificationHandlers } = await import('./ipc/notifications')
  const { registerCalendarHandlers } = await import('./ipc/calendar')
  const { registerBackupHandlers } = await import('./ipc/backup')
  const { backupProvider, beginBackupSession, endBackupSession, setRestoreOutcome } = await import('./services/backups')
  const { registerNotificationProvider } = await import('./services/notifications')
  const { NOTIFICATION_PROVIDERS } = await import('./services/notification-providers')
  const { startNotificationToasts } = await import('./services/notification-toasts')
  const { seedDefaults } = await import('./services/seed')

  const settings = await applyStoredFormatting()
  await seedDefaults(settings.language === 'en' ? 'en' : 'el')

  setAppMenu()
  setRestoreOutcome(restored)
  const mainWindow = createMainWindow()
  mainWindowRef = mainWindow
  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
    startNotificationToasts(mainWindow)
    void beginBackupSession()
    endSession = endBackupSession
  })

  registerSettingsHandlers()
  registerPdfHandlers()
  registerMemberHandlers()
  registerInstitutionHandlers()
  registerAccountHandlers()
  registerCategoryHandlers()
  registerTransactionHandlers()
  registerImportHandlers()
  registerRuleHandlers()
  registerSubscriptionHandlers()
  registerBudgetHandlers()
  registerOverviewHandlers()
  registerProjectionHandlers()
  registerReportHandlers()
  registerRecurringHandlers()
  registerDebtHandlers()
  registerGoalHandlers()
  registerNotificationHandlers()
  registerCalendarHandlers()
  registerBackupHandlers()
  for (const provider of [...NOTIFICATION_PROVIDERS, backupProvider]) registerNotificationProvider(provider)
  registerWindowHandlers(mainWindow)

  if (process.env['ELECTRON_RENDERER_URL']) {
    void mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}).catch(err => {
  console.error('[STARTUP] Fatal error during app initialization:', err)
  process.exit(1)
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('will-quit', async event => {
  // Close the database cleanly before the process exits
  event.preventDefault()
  try {
    await prismaInstance?.$disconnect()
    if (sqliteInstance) {
      await endSession?.()
      // The portable edition uses DELETE journaling: there is no WAL to fold back
      if (!isPortable()) sqliteInstance.pragma('wal_checkpoint(TRUNCATE)')
      sqliteInstance.close()
    }
  } catch (err) {
    console.error('[SHUTDOWN] Error while closing the database:', err)
  }
  // app.exit (not process.exit) also starts the app again after a restore asked for a relaunch
  app.exit(0)
})
