import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'fs'
import { dirname, join } from 'path'
import type Database from 'better-sqlite3'

/** Startup copies kept in HomeBudget-data/backups on the portable edition */
export const KEEP_STARTUP_COPIES = 5

/** Copies written before pending migrations run on an existing database (both editions) */
export const KEEP_PRE_MIGRATE_COPIES = 3

/**
 * Keeps the newest `keep` copies starting with `prefix`. Sorted by name (the timestamp), not mtime:
 * copyFileSync keeps the source's modified time on Windows.
 */
export function pruneCopies(dir: string, prefix: string, keep: number): void {
  const copies = readdirSync(dir)
    .filter(f => f.startsWith(prefix) && f.endsWith('.db'))
    .sort()
    .reverse()
  for (const f of copies.slice(keep)) rmSync(join(dir, f), { force: true })
}

export function pruneStartupCopies(dir: string, keep = KEEP_STARTUP_COPIES): void {
  pruneCopies(dir, 'startup-', keep)
}

/** Local time as `yyyyMMdd-HHmmss`, the part of a copy's name it is sorted by */
export function stamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

/**
 * Portable edition: copies the database before any connection opens, so a stick
 * pulled out mid-write still leaves a recent good copy. With DELETE journaling and
 * no open connection a plain file copy is consistent. Failures never block startup.
 */
export function writeStartupCopy(dbFile: string, now = new Date()): void {
  if (!existsSync(dbFile)) return
  try {
    const dir = join(dirname(dbFile), 'backups')
    mkdirSync(dir, { recursive: true })
    copyFileSync(dbFile, join(dir, `startup-${stamp(now)}.db`))
    pruneStartupCopies(dir)
  } catch (err) {
    console.error('[PORTABLE] Startup copy failed:', err)
  }
}

/**
 * Consistent copy of the database before it is migrated (VACUUM INTO works in WAL and in the
 * portable DELETE mode). Throws when the copy can't be written, leaving no partial file behind.
 * Returns the file written.
 */
export function writePreMigrateCopy(db: Database.Database, dir: string, now = new Date()): string {
  mkdirSync(dir, { recursive: true })
  const file = join(dir, `pre-migrate-${stamp(now)}.db`)
  rmSync(file, { force: true })
  try {
    db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`)
  } catch (err) {
    rmSync(file, { force: true })
    throw err
  }
  pruneCopies(dir, 'pre-migrate-', KEEP_PRE_MIGRATE_COPIES)
  return file
}
