/**
 * Restoring a backup (no Electron). The chosen copy is checked and left as `restore-staged.db`; the
 * swap happens on the next start, before anything opens the database. The current data is kept first
 * as a `pre-restore` copy, so a restore can itself be undone.
 */
import { existsSync, readFileSync, renameSync, rmSync } from 'fs'
import { dirname, join } from 'path'
import Database from 'better-sqlite3'
import type { RestoreOutcome } from '../../shared/backups'
import { removeDatabaseFile, writeBackup, writeFileAtomic } from './backup-files'
import { stamp } from './startup-backup'

const stagedFile = (dbFile: string) => join(dirname(dbFile), 'restore-staged.db')
const noteFile = (dbFile: string) => join(dirname(dbFile), 'restore-staged.json')

export const hasStagedRestore = (dbFile: string) => existsSync(stagedFile(dbFile))

/** Puts an already checked file (see stageBackup) in line for the next start; `at` = the time shown to the user */
export function commitStagedRestore(dbFile: string, checkedFile: string, at: string): void {
  writeFileAtomic(noteFile(dbFile), JSON.stringify({ at }))
  removeDatabaseFile(stagedFile(dbFile))
  renameSync(checkedFile, stagedFile(dbFile))
}

function readNote(dbFile: string): string | null {
  try {
    const { at } = JSON.parse(readFileSync(noteFile(dbFile), 'utf8')) as { at?: unknown }
    return typeof at === 'string' && !Number.isNaN(Date.parse(at)) ? at : null
  } catch {
    return null
  }
}

/** Renames a database with its -wal/-shm; on failure everything is back under its old name */
function moveDatabase(from: string, to: string): void {
  const moved: string[] = []
  try {
    for (const suffix of ['', '-wal', '-shm']) {
      if (!existsSync(from + suffix)) continue
      renameSync(from + suffix, to + suffix)
      moved.push(suffix)
    }
  } catch (err) {
    for (const suffix of moved) renameSync(to + suffix, from + suffix)
    throw err
  }
}

/**
 * Applies a staged restore, if there is one. When a step fails the original database is back in place
 * and the staged file is dropped, so the app starts with the data it had.
 */
export function applyStagedRestore(dbFile: string, backupsDir: string, now = new Date()): RestoreOutcome | null {
  if (!hasStagedRestore(dbFile)) return null
  const at = readNote(dbFile)
  const aside = `${dbFile.replace(/\.db$/, '')}.replaced-${stamp(now)}.db`
  let ok = false
  let kept = true
  try {
    kept = !existsSync(dbFile) || keepCurrent(dbFile, backupsDir, now)
    if (existsSync(dbFile)) moveDatabase(dbFile, aside)
    try {
      renameSync(stagedFile(dbFile), dbFile)
    } catch (err) {
      if (existsSync(aside)) moveDatabase(aside, dbFile)
      throw err
    }
    ok = true
    // Without a good copy (a damaged database, a full disk) the replaced file itself is what is kept
    if (kept) {
      try { removeDatabaseFile(aside) } catch (err) { console.error('[RESTORE] Replaced file not removed:', err) }
    }
  } catch (err) {
    console.error('[RESTORE] Not applied, the data is unchanged:', err)
    try { removeDatabaseFile(stagedFile(dbFile)) } catch { /* reported above */ }
  }
  try { rmSync(noteFile(dbFile), { force: true }) } catch { /* only a label */ }
  return { ok, at, keptAsFile: ok && !kept }
}

function keepCurrent(dbFile: string, backupsDir: string, now: Date): boolean {
  let db: Database.Database | null = null
  try {
    db = new Database(dbFile)
    writeBackup(db, backupsDir, 'pre-restore', now)
    return true
  } catch {
    return false // logged by writeBackup, or not a database at all
  } finally {
    db?.close()
  }
}
