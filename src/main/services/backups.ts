// Backups (roadmap #14): a checked copy on quit, by hand or after a session that did not close
// normally, next to the database and, if the user chose one, in a second folder; and the restore,
// which is prepared here and applied on the next start (db/restore.ts).

import { randomUUID } from 'crypto'
import { existsSync, statSync } from 'fs'
import { basename, dirname, join, resolve } from 'path'
import { app, dialog, shell } from 'electron'
import { dbPath } from '../db/db-path'
import { sqlite } from '../db/prisma'
import {
  copyBackupTo,
  isFolderWritable,
  listBackupFiles,
  parseBackupName,
  removeDatabaseFile,
  stageBackup,
  writeBackup,
} from '../db/backup-files'
import { backupDir, getMigrationsDir } from '../db/migrate'
import { readBundledMigrations } from '../db/migration-runner'
import { commitStagedRestore, hasStagedRestore } from '../db/restore'
import type { BackupHealth, BackupItem, BackupKind, BackupOverview, BackupPlace, BackupPreview, PickedBackup, RestoreOutcome } from '../../shared/backups'
import { todayDateOnly } from '../../shared/date-only'
import { computeBackupFailed } from './notification-providers'
import type { NotificationProvider } from './notifications'
import { readBackupState, updateBackupState } from './backup-state'

/** Set once at start when the app began with a restore; Settings shows it for this session */
let restored: RestoreOutcome | null = null

export function setRestoreOutcome(outcome: RestoreOutcome | null): void {
  restored = outcome
}

// ── Writing ──────────────────────────────────────────────────────────────────

/**
 * Makes a copy next to the database and in the second folder. A second folder that is away never fails
 * the backup; it is remembered and shown. Returns the file name.
 * Throws: 'BACKUP_WRITE_FAILED', 'BACKUP_SOURCE_DAMAGED'
 */
export function createBackup(kind: Extract<BackupKind, 'auto' | 'manual'>, now = new Date()): string {
  const state = readBackupState()
  let name: string
  try {
    name = writeBackup(sqlite, backupDir(), kind, now)
  } catch (err) {
    updateBackupState({
      localError: err instanceof Error ? err.message : 'BACKUP_WRITE_FAILED',
      localFailingSince: state.localFailingSince ?? now.toISOString(),
    })
    throw err
  }
  let extraFailingSince: string | null = null
  if (state.folder) {
    try {
      copyBackupTo(join(backupDir(), name), name, state.folder, kind)
    } catch {
      extraFailingSince = state.extraFailingSince ?? now.toISOString()
    }
  }
  updateBackupState({ localError: null, localFailingSince: null, extraFailingSince })
  return name
}

/**
 * After the window is up: catches up on a session that ended without its copy, and marks this one open.
 * A restore gets a copy too, so the newest one is what the user chose and not what they left behind.
 */
export function beginBackupSession(): void {
  try {
    if (readBackupState().sessionOpen || restored?.ok) createBackup('auto')
  } catch (err) {
    console.error('[BACKUP] Copy at start failed:', err)
  }
  try {
    updateBackupState({ sessionOpen: true })
  } catch (err) {
    console.error('[BACKUP] Settings not saved:', err)
  }
}

/** On quit, while the database is still open. Never throws: closing must not depend on it. */
export function endBackupSession(): void {
  try {
    // The restore keeps its own copy of the current data on the next start
    if (!hasStagedRestore(dbPath)) createBackup('auto')
  } catch (err) {
    console.error('[BACKUP] Copy on quit failed:', err)
  }
  try {
    // A failed copy is remembered as such; another try at the next start would only repeat it
    updateBackupState({ sessionOpen: false })
  } catch (err) {
    console.error('[BACKUP] Settings not saved:', err)
  }
}

// ── Reading ──────────────────────────────────────────────────────────────────

function folderOf(place: BackupPlace): string | null {
  return place === 'local' ? backupDir() : readBackupState().folder
}

/** Every copy in both folders, the same file listed once, newest first */
function listItems(folder: string | null): BackupItem[] {
  const byName = new Map<string, BackupItem>()
  for (const [place, dir] of [['local', backupDir()], ['extra', folder]] as const) {
    if (!dir) continue
    for (const f of listBackupFiles(dir)) {
      const known = byName.get(f.name)
      if (known) known.places.push(place)
      else byName.set(f.name, { id: `${place}:${f.name}`, kind: f.kind, at: f.at.toISOString(), sizeBytes: f.sizeBytes, places: [place] })
    }
  }
  return [...byName.values()].sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id))
}

export function getBackupOverview(): BackupOverview {
  const state = readBackupState()
  return {
    items: listItems(state.folder),
    folder: state.folder,
    folderAvailable: state.folder !== null && existsSync(state.folder),
    localError: state.localError,
    extraFailing: state.extraFailingSince !== null,
    restored,
  }
}

export function getBackupHealth(): BackupHealth {
  const { folder, localFailingSince, extraFailingSince } = readBackupState()
  return { localFailingSince, extraFailingSince: folder ? extraFailingSince : null }
}

/** Registered with the others in index.ts; here because it reads files, not the database */
export const backupProvider: NotificationProvider = async now => computeBackupFailed(getBackupHealth(), todayDateOnly(now))

// ── Second folder ────────────────────────────────────────────────────────────

const samePath = (a: string, b: string) =>
  process.platform === 'win32' ? resolve(a).toLowerCase() === resolve(b).toLowerCase() : resolve(a) === resolve(b)

/**
 * The user picks the second folder; a copy goes there at once, so they see that it works.
 * Returns false when cancelled. Throws: 'BACKUP_SAME_FOLDER', 'BACKUP_FOLDER_NOT_WRITABLE', and as createBackup
 */
export async function chooseBackupFolder(title: unknown): Promise<boolean> {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: typeof title === 'string' ? title : undefined,
    properties: ['openDirectory', 'createDirectory'],
  })
  if (canceled || filePaths.length === 0) return false
  const folder = filePaths[0]
  if (samePath(folder, backupDir()) || samePath(folder, dirname(dbPath))) throw new Error('BACKUP_SAME_FOLDER')
  if (!isFolderWritable(folder)) throw new Error('BACKUP_FOLDER_NOT_WRITABLE')
  updateBackupState({ folder, extraFailingSince: null })
  createBackup('auto')
  return true
}

/** Stops copying to the second folder; the copies already there stay */
export function clearBackupFolder(): void {
  updateBackupState({ folder: null, extraFailingSince: null })
}

/** Throws: 'INVALID_INPUT', 'BACKUP_FOLDER_MISSING' */
export async function openBackupFolder(place: unknown): Promise<void> {
  if (place !== 'local' && place !== 'extra') throw new Error('INVALID_INPUT')
  const dir = folderOf(place)
  if (!dir || !existsSync(dir) || await shell.openPath(dir)) throw new Error('BACKUP_FOLDER_MISSING')
}

// ── Restore ──────────────────────────────────────────────────────────────────

/** The last file picked in the dialog; the renderer only knows its id */
let picked: { id: string; path: string } | null = null

/** Labels come from the renderer, in the app language. Returns null when the user cancels */
export async function pickBackupFile(labels: unknown): Promise<PickedBackup | null> {
  const { title, filterName } = (labels ?? {}) as { title?: unknown; filterName?: unknown }
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: typeof title === 'string' ? title : undefined,
    properties: ['openFile'],
    filters: [{ name: typeof filterName === 'string' ? filterName : 'Home Budget', extensions: ['db'] }],
  })
  if (canceled || filePaths.length === 0) return null
  picked = { id: `file:${randomUUID()}`, path: filePaths[0] }
  return { id: picked.id, fileName: basename(picked.path) }
}

/** Path and time of a listed or picked backup. Throws: 'BACKUP_NOT_FOUND' */
function locate(id: unknown): { path: string; at: string } {
  if (typeof id !== 'string') throw new Error('BACKUP_NOT_FOUND')
  const place = id.slice(0, id.indexOf(':'))
  const name = id.slice(id.indexOf(':') + 1)
  let path: string | null = null
  if (picked && id === picked.id) path = picked.path
  // The strict name pattern also keeps the id inside the folder
  else if ((place === 'local' || place === 'extra') && parseBackupName(name)) {
    const dir = folderOf(place)
    path = dir && join(dir, name)
  }
  if (!path || !existsSync(path)) throw new Error('BACKUP_NOT_FOUND')
  const named = parseBackupName(basename(path))
  return { path, at: (named?.at ?? statSync(path).mtime).toISOString() }
}

const checkFile = () => join(dirname(dbPath), 'restore-check.db')

function stage(path: string): number {
  return stageBackup(path, checkFile(), readBundledMigrations(getMigrationsDir()))
}

/**
 * Checks a backup and says what it holds, before the user confirms.
 * Throws: 'BACKUP_NOT_FOUND', 'BACKUP_UNREADABLE', 'BACKUP_NOT_HOME_BUDGET', 'BACKUP_NEWER_THAN_APP'
 */
export function previewBackup(id: unknown): BackupPreview {
  const { path, at } = locate(id)
  const transactions = stage(path)
  removeDatabaseFile(checkFile())
  const { n } = sqlite.prepare('SELECT COUNT(*) AS n FROM "Transaction"').get() as { n: number }
  return { id: String(id), at, transactions, currentTransactions: n }
}

/** Checks the backup again, puts it in line and restarts the app, which then applies it. Throws as previewBackup */
export function restoreBackup(id: unknown): void {
  const { path, at } = locate(id)
  stage(path)
  commitStagedRestore(dbPath, checkFile(), at)
  app.relaunch()
  app.quit()
}
