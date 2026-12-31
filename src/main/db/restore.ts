/**
 * Restoring a backup (no Electron). The chosen copy is checked and left as `restore-staged.db`; the
 * swap happens on the next start, before anything opens the database. The current data is kept first
 * as a `pre-restore` copy, so a restore can itself be undone. The replaced file stays beside it until the
 * restored data has been brought up to date, so a backup that can't be never leaves the app unable to open.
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

/** Renames a database with its side files, which must never end up next to another database; on failure everything is back under its old name */
function moveDatabase(from: string, to: string): void {
  const moved: string[] = []
  try {
    for (const suffix of ['', '-wal', '-shm', '-journal']) {
      if (!existsSync(from + suffix)) continue
      renameSync(from + suffix, to + suffix)
      moved.push(suffix)
    }
  } catch (err) {
    for (const suffix of moved) renameSync(to + suffix, from + suffix)
    throw err
  }
}

export interface AppliedRestore {
  outcome: RestoreOutcome
  /** The replaced database, still on disk until migrateAfterRestore settles it; null when there was none */
  replaced: string | null
}

/**
 * Applies a staged restore, if there is one. When a step fails the original database is back in place
 * and the staged file is dropped, so the app starts with the data it had. `keepReplaced`: the replaced
 * file is kept for good even when it could be copied (a damaged one, whose copy may lack something).
 */
export function applyStagedRestore(dbFile: string, backupsDir: string, now = new Date(), keepReplaced = false): AppliedRestore | null {
  if (!hasStagedRestore(dbFile)) return null
  const at = readNote(dbFile)
  const aside = `${dbFile.replace(/\.db$/, '')}.replaced-${stamp(now)}.db`
  let ok = false
  let kept = true
  let replaced: string | null = null
  try {
    kept = !existsSync(dbFile) || keepCurrent(dbFile, backupsDir, now)
    if (existsSync(dbFile)) {
      moveDatabase(dbFile, aside)
      replaced = aside
    }
    try {
      renameSync(stagedFile(dbFile), dbFile)
    } catch (err) {
      if (replaced) moveDatabase(replaced, dbFile)
      throw err
    }
    ok = true
  } catch (err) {
    console.error('[RESTORE] Not applied, the data is unchanged:', err)
    try { removeDatabaseFile(stagedFile(dbFile)) } catch { /* reported above */ }
  }
  try { rmSync(noteFile(dbFile), { force: true }) } catch { /* only a label */ }
  // Without a good copy (a damaged database, a full disk) the replaced file itself is what is kept
  return { outcome: { ok, at, keptAsFile: ok && replaced !== null && (!kept || keepReplaced) }, replaced: ok ? replaced : null }
}

/**
 * Runs the migrations, after a restore if there was one. When the restored data can't be brought up to
 * date, the replaced database is put back and the app goes on with it. Returns the restore's final outcome.
 * Throws what `migrate` throws, when there is nothing to go back to that opens.
 */
export function migrateAfterRestore(dbFile: string, applied: AppliedRestore | null, migrate: () => void): RestoreOutcome | null {
  if (!applied?.replaced) {
    migrate()
    return applied?.outcome ?? null
  }
  try {
    migrate()
  } catch (err) {
    console.error('[RESTORE] The restored data could not be updated:', err)
    try {
      putBack(dbFile, applied.replaced)
      migrate()
    } catch (second) {
      console.error('[RESTORE] The replaced data does not open either:', second)
      throw err
    }
    return { ok: false, at: applied.outcome.at, keptAsFile: false }
  }
  if (!applied.outcome.keptAsFile) {
    try { removeDatabaseFile(applied.replaced) } catch (err) { console.error('[RESTORE] Replaced file not removed:', err) }
  }
  return applied.outcome
}

/** Swaps the replaced database back in; the restored one goes only once that has worked */
function putBack(dbFile: string, replaced: string): void {
  const rejected = join(dirname(dbFile), 'restore-rejected.db')
  removeDatabaseFile(rejected)
  moveDatabase(dbFile, rejected)
  try {
    moveDatabase(replaced, dbFile)
  } catch (err) {
    moveDatabase(rejected, dbFile)
    throw err
  }
  try { removeDatabaseFile(rejected) } catch (err) { console.error('[RESTORE] Rejected copy not removed:', err) }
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
