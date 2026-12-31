/**
 * Backup copies as files (no Electron): names, which ones are kept, writing one, checking one.
 * A copy is written under a temporary name, checked, then renamed; older ones are pruned only after
 * that, so a failed or damaged copy never costs a good one.
 */
import { chmodSync, closeSync, copyFileSync, existsSync, mkdirSync, openSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'fs'
import { readdir, stat } from 'fs/promises'
import { dirname, join } from 'path'
import Database from 'better-sqlite3'
import type { BackupKind } from '../../shared/backups'
import { newerThanBundled, type BundledMigration } from './migration-runner'
import { pruneCopies, stamp } from './startup-backup'

/** Automatic copies: the newest few whatever their day, then one a day, then one a month */
export const KEEP_LATEST = 3
export const KEEP_DAYS = 14
export const KEEP_MONTHS = 12
export const KEEP_PRE_RESTORE_COPIES = 3

const NAME = /^(auto|manual|pre-restore|startup|pre-migrate)-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})\.db$/

/** Kind and local time in a copy's file name; null for any other file */
export function parseBackupName(name: string): { kind: BackupKind; at: Date } | null {
  const m = NAME.exec(name)
  if (!m) return null
  const [y, mo, d, h, mi, s] = m.slice(2).map(Number)
  return { kind: m[1] as BackupKind, at: new Date(y, mo - 1, d, h, mi, s) }
}

export interface BackupFile {
  name: string
  kind: BackupKind
  at: Date
  sizeBytes: number
}

/** The copies in a folder, newest first; other files are left out. An unreadable folder has none. */
export function listBackupFiles(dir: string): BackupFile[] {
  let names: string[]
  try {
    names = readdirSync(dir)
  } catch {
    return []
  }
  return names
    .flatMap(name => {
      const parsed = parseBackupName(name)
      if (!parsed) return []
      try {
        return [{ name, ...parsed, sizeBytes: statSync(join(dir, name)).size }]
      } catch {
        return [] // removed meanwhile
      }
    })
    .sort((a, b) => b.at.getTime() - a.at.getTime() || a.name.localeCompare(b.name))
}

/** How long a folder may take to answer: a network folder that is offline can block for much longer */
export const FOLDER_TIMEOUT_MS = 3000

/** The answer, or `fallback` when it fails or takes too long */
export async function answerWithin<T, F>(work: Promise<T>, fallback: F, ms = FOLDER_TIMEOUT_MS): Promise<T | F> {
  let timer: NodeJS.Timeout | undefined
  const late = new Promise<F>(resolve => { timer = setTimeout(() => resolve(fallback), ms) })
  try {
    return await Promise.race([work.catch(() => fallback), late])
  } finally {
    clearTimeout(timer)
  }
}

/** False for a folder that is gone, unplugged or offline; never holds up the app */
export const folderAnswers = (dir: string): Promise<boolean> => answerWithin(stat(dir).then(s => s.isDirectory()), false)

/** listBackupFiles for a folder that may be offline; null when it does not answer */
export function readBackupFolder(dir: string): Promise<BackupFile[] | null> {
  const read = async () => {
    const files = await Promise.all((await readdir(dir)).map(async name => {
      const parsed = parseBackupName(name)
      const info = parsed && await stat(join(dir, name)).catch(() => null)
      return parsed && info ? [{ name, ...parsed, sizeBytes: info.size }] : []
    }))
    return files.flat()
  }
  return answerWithin(read(), null)
}

/** Automatic copies that are no longer needed (see KEEP_*); names of other kinds are ignored */
export function expiredAutoCopies(names: string[]): string[] {
  const autos = names.filter(n => parseBackupName(n)?.kind === 'auto').sort().reverse()
  const keep = new Set(autos.slice(0, KEEP_LATEST))
  const keepNewestPer = (prefixLength: number, count: number) => {
    const seen = new Set<string>()
    for (const name of autos) {
      const period = name.slice('auto-'.length, 'auto-'.length + prefixLength)
      if (seen.has(period)) continue
      if (seen.size === count) break
      seen.add(period)
      keep.add(name)
    }
  }
  keepNewestPer('yyyyMMdd'.length, KEEP_DAYS)
  keepNewestPer('yyyyMM'.length, KEEP_MONTHS)
  return autos.filter(n => !keep.has(n))
}

/** Removes the copies of this kind that are past their keep rule; the user's own (`manual`) are never removed */
export function pruneBackups(dir: string, kind: BackupKind): void {
  if (kind === 'auto') {
    for (const name of expiredAutoCopies(readdirSync(dir))) rmSync(join(dir, name), { force: true })
  } else if (kind === 'pre-restore') {
    pruneCopies(dir, 'pre-restore-', KEEP_PRE_RESTORE_COPIES)
  }
}

/** Broken rules of single rows (an old NULL, say) are not a damaged file */
const ROW_RULE = /^(NULL value in|CHECK constraint failed in|NUMERIC value in|TEXT value in|non-\w+ value in)/

/** The first structural problem SQLite finds, or null when the file is sound. Throws when it can't be read at all. */
export function integrityProblem(db: Database.Database): string | null {
  const rows = db.prepare('PRAGMA quick_check').all() as { quick_check: string }[]
  return rows.map(r => r.quick_check).find(r => r !== 'ok' && !ROW_RULE.test(r)) ?? null
}

/** Not a database, or a damaged one; a locked or missing file is neither */
export function isDamagedError(err: unknown): boolean {
  const code = (err as { code?: unknown } | null)?.code
  return typeof code === 'string' && (code === 'SQLITE_NOTADB' || code.startsWith('SQLITE_CORRUPT'))
}

/** The copy could not be made or opened for now (disk full, file in use, no permission); says nothing about the backup itself */
function isCopyProblem(err: unknown): boolean {
  const code = (err as { code?: unknown } | null)?.code
  if (typeof code !== 'string') return false
  return /^SQLITE_(FULL|BUSY|READONLY|CANTOPEN|IOERR_WRITE)/.test(code) || (/^E[A-Z]+$/.test(code) && !['ENOENT', 'EIO', 'EISDIR'].includes(code))
}

/** True when an existing database file can't be read or is damaged. Other errors (locked, no permission) are thrown. */
export function isDatabaseDamaged(file: string): boolean {
  if (!existsSync(file)) return false
  let db: Database.Database | null = null
  try {
    db = new Database(file)
    return integrityProblem(db) !== null
  } catch (err) {
    if (isDamagedError(err)) return true
    throw err
  } finally {
    db?.close()
  }
}

/** Removes a temporary copy with whatever SQLite left beside it */
export function removeDatabaseFile(file: string): void {
  for (const suffix of ['', '-wal', '-shm', '-journal']) {
    // Windows refuses to delete a read-only file
    if (existsSync(file + suffix)) chmodSync(file + suffix, 0o600)
    rmSync(file + suffix, { force: true })
  }
}

/**
 * Writes a checked copy of an open database into `dir` and prunes that kind. Changes still in the
 * WAL are included. Returns the file name.
 * Throws: 'BACKUP_WRITE_FAILED', 'BACKUP_SOURCE_DAMAGED'
 */
export function writeBackup(db: Database.Database, dir: string, kind: BackupKind, now = new Date()): string {
  const name = `${kind}-${stamp(now)}.db`
  const temp = join(dir, `${name}.tmp`)
  try {
    mkdirSync(dir, { recursive: true })
    removeDatabaseFile(temp)
    db.exec(`VACUUM INTO '${temp.replace(/'/g, "''")}'`)
    if (isDatabaseDamaged(temp)) throw new Error('BACKUP_SOURCE_DAMAGED')
    renameSync(temp, join(dir, name))
  } catch (err) {
    try { removeDatabaseFile(temp) } catch { /* the first error is what matters */ }
    console.error(`[BACKUP] ${kind} copy failed:`, err)
    if (isDamagedError(err) || (err instanceof Error && err.message === 'BACKUP_SOURCE_DAMAGED')) throw new Error('BACKUP_SOURCE_DAMAGED')
    throw new Error('BACKUP_WRITE_FAILED')
  }
  tryPrune(dir, kind)
  return name
}

/** An old copy that can't be removed (open elsewhere) must not turn a good backup into a failure */
function tryPrune(dir: string, kind: BackupKind): void {
  try {
    pruneBackups(dir, kind)
  } catch (err) {
    console.error('[BACKUP] Old copies not removed:', err)
  }
}

/** Copies a finished backup to the second folder. The folder is never created: a missing one is an unplugged drive. */
export function copyBackupTo(file: string, name: string, dir: string, kind: BackupKind): void {
  const temp = join(dir, `${name}.tmp`)
  try {
    copyFileSync(file, temp)
    if (statSync(temp).size !== statSync(file).size) throw new Error('size differs')
    renameSync(temp, join(dir, name))
  } catch (err) {
    try { rmSync(temp, { force: true }) } catch { /* the drive is gone */ }
    console.error('[BACKUP] Copy to the second folder failed:', err)
    throw new Error('BACKUP_WRITE_FAILED')
  }
  tryPrune(dir, kind)
}

/** True when a file can be written there; the folder is not created */
export function isFolderWritable(dir: string): boolean {
  const probe = join(dir, '.home-budget-write-test')
  try {
    closeSync(openSync(probe, 'w'))
    rmSync(probe, { force: true })
    return true
  } catch {
    return false
  }
}

const REQUIRED_TABLES = ['_prisma_migrations', 'AppSettings', 'Account', 'Transaction']

/**
 * Copies a backup (or any database file) to `target` and checks it there, so the original is never
 * opened or changed. Changes left in a `-wal` beside it are folded in, and a write that was cut off (a
 * `-journal`, as on a stick pulled out) is undone. Returns its number of transactions.
 * Throws: 'BACKUP_UNREADABLE', 'BACKUP_CHECK_FAILED', 'BACKUP_NOT_HOME_BUDGET', 'BACKUP_NEWER_THAN_APP'
 */
export function stageBackup(source: string, target: string, bundled: BundledMigration[]): number {
  let db: Database.Database | null = null
  try {
    mkdirSync(dirname(target), { recursive: true })
    removeDatabaseFile(target)
    for (const suffix of ['', '-wal', '-journal']) {
      if (suffix && !existsSync(source + suffix)) continue
      copyFileSync(source + suffix, target + suffix)
      // The copy takes over a read-only mark, and the app could not start on such a database
      chmodSync(target + suffix, 0o600)
    }
    db = new Database(target)
    db.pragma('journal_mode = DELETE')
    if (integrityProblem(db) !== null) throw new Error('BACKUP_UNREADABLE')

    const tables = new Set((db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map(t => t.name))
    if (!REQUIRED_TABLES.every(t => tables.has(t))) throw new Error('BACKUP_NOT_HOME_BUDGET')

    const applied = db.prepare('SELECT migration_name FROM "_prisma_migrations" WHERE rolled_back_at IS NULL').all() as { migration_name: string }[]
    if (newerThanBundled(applied.map(r => r.migration_name), bundled).length > 0) throw new Error('BACKUP_NEWER_THAN_APP')

    const { n } = db.prepare('SELECT COUNT(*) AS n FROM "Transaction"').get() as { n: number }
    db.close()
    return n
  } catch (err) {
    try {
      db?.close()
      removeDatabaseFile(target)
    } catch { /* the first error is what matters */ }
    const code = err instanceof Error ? err.message : ''
    if (code === 'BACKUP_NOT_HOME_BUDGET') throw new Error('BACKUP_NOT_HOME_BUDGET')
    if (code === 'BACKUP_NEWER_THAN_APP') throw new Error('BACKUP_NEWER_THAN_APP')
    if (code !== 'BACKUP_UNREADABLE') console.error('[BACKUP] Not readable:', err)
    throw new Error(isCopyProblem(err) ? 'BACKUP_CHECK_FAILED' : 'BACKUP_UNREADABLE')
  }
}

/** Writes a small text file in one step, so a crash never leaves half of it */
export function writeFileAtomic(file: string, text: string): void {
  writeFileSync(`${file}.tmp`, text, 'utf8')
  renameSync(`${file}.tmp`, file)
}
