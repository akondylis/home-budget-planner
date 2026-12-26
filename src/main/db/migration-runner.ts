/**
 * Pure migration core (no Electron): shared by the start-up runner (migrate.ts) and the tests.
 *
 * Each pending migration runs in its own transaction, so a failure leaves the database exactly as it
 * was and the next start can try again. Foreign keys are switched off before BEGIN: the table rebuilds
 * Prisma writes (`PRAGMA foreign_keys=OFF` inline) do nothing inside a transaction, and with foreign
 * keys on, DROP TABLE would cascade-delete the child rows.
 */
import { createHash } from 'crypto'
import { existsSync, readdirSync, readFileSync } from 'fs'
import { join } from 'path'

/** The subset of better-sqlite3 used here */
export interface MigrationDb {
  exec(sql: string): void
  prepare(sql: string): {
    run(...params: never[]): unknown
    get(...params: never[]): unknown
    all(...params: never[]): unknown[]
  }
}

export interface BundledMigration {
  name: string
  sql: string
  checksum: string
}

export interface MigrationReport {
  /** Names applied by this run, in order */
  applied: string[]
  /** Applied rows whose stored checksum differs from the bundled file (logged, never blocking) */
  checksumMismatches: string[]
  /** Applied names older than the newest bundled migration that are no longer bundled (ignored) */
  retired: string[]
}

export class MigrationError extends Error {
  constructor(
    readonly code: 'DB_NEWER_THAN_APP' | 'BACKUP_FAILED' | 'MIGRATION_FAILED',
    readonly migration: string | null,
    message: string,
  ) {
    super(message)
    this.name = 'MigrationError'
  }
}

/** sha256 of the SQL with line endings normalised (a git autocrlf checkout must not change it) */
export function migrationChecksum(sql: string): string {
  return createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex')
}

/** Migration folders in apply order (folders without a migration.sql are skipped) */
export function readBundledMigrations(dir: string): BundledMigration[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter(d => d.isDirectory() && existsSync(join(dir, d.name, 'migration.sql')))
    .map(d => d.name)
    .sort()
    .map(name => {
      const sql = readFileSync(join(dir, name, 'migration.sql'), 'utf-8')
      return { name, sql, checksum: migrationChecksum(sql) }
    })
}

const CREATE_TRACKING_TABLE = `
  CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
    "id"                    TEXT PRIMARY KEY NOT NULL,
    "checksum"              TEXT NOT NULL,
    "finished_at"           DATETIME,
    "migration_name"        TEXT NOT NULL,
    "logs"                  TEXT,
    "rolled_back_at"        DATETIME,
    "started_at"            DATETIME NOT NULL DEFAULT current_timestamp,
    "applied_steps_count"   INTEGER UNSIGNED NOT NULL DEFAULT 0
  )`

interface AppliedRow { migration_name: string; checksum: string }

function appliedRows(db: MigrationDb): AppliedRow[] {
  return db.prepare('SELECT migration_name, checksum FROM "_prisma_migrations" WHERE rolled_back_at IS NULL')
    .all() as AppliedRow[]
}

/** Names of the bundled migrations the database has not applied yet */
export function pendingMigrations(db: MigrationDb, bundled: BundledMigration[]): string[] {
  db.exec(CREATE_TRACKING_TABLE)
  const done = new Set(appliedRows(db).map(r => r.migration_name))
  return bundled.filter(m => !done.has(m.name)).map(m => m.name)
}

/**
 * Applied names written by a newer app: unknown to this build and after its newest bundled migration
 * (names sort by time stamp). An older unknown name is a retired dev migration and is not returned.
 */
export function newerThanBundled(appliedNames: string[], bundled: BundledMigration[]): string[] {
  const known = new Set(bundled.map(m => m.name))
  const latest = bundled[bundled.length - 1]?.name ?? ''
  return appliedNames.filter(name => !known.has(name) && name > latest)
}

function foreignKeyViolations(db: MigrationDb): number {
  return db.prepare('PRAGMA foreign_key_check').all().length
}

/**
 * Applies the missing migrations. Throws MigrationError DB_NEWER_THAN_APP (nothing applied) when the
 * database lists a migration this build does not bundle, MIGRATION_FAILED when one fails (rolled back).
 */
export function applyMigrations(
  db: MigrationDb,
  bundled: BundledMigration[],
  newId: () => string,
  log: (line: string) => void = () => {},
): MigrationReport {
  db.exec(CREATE_TRACKING_TABLE)
  const rows = appliedRows(db)
  const known = new Map(bundled.map(m => [m.name, m]))

  // Names sort by time stamp. One after the newest bundled migration was written by a newer app;
  // an older unknown one was retired during development and is only reported.
  const latest = bundled[bundled.length - 1]?.name ?? ''
  const unknown = rows.map(r => r.migration_name).filter(name => !known.has(name))
  const newer = newerThanBundled(rows.map(r => r.migration_name), bundled)
  if (newer.length > 0) {
    throw new MigrationError('DB_NEWER_THAN_APP', newer[0],
      `Database has migrations newer than this version: ${newer.join(', ')}`)
  }
  const retired = unknown.filter(name => name <= latest)

  // Legacy rows (written with an empty checksum) get theirs; a differing one is only reported
  const checksumMismatches: string[] = []
  const fillChecksum = db.prepare('UPDATE "_prisma_migrations" SET checksum = ? WHERE migration_name = ? AND checksum = \'\'')
  for (const row of rows) {
    const m = known.get(row.migration_name)
    if (!m) continue
    if (row.checksum === '') fillChecksum.run(m.checksum as never, m.name as never)
    else if (row.checksum !== m.checksum) checksumMismatches.push(m.name)
  }

  const done = new Set(rows.map(r => r.migration_name))
  const record = db.prepare(`
    INSERT INTO "_prisma_migrations" (id, checksum, migration_name, finished_at, applied_steps_count)
    VALUES (?, ?, ?, datetime('now'), 1)`)
  const applied: string[] = []

  for (const m of bundled) {
    if (done.has(m.name)) continue
    log(`[Migration] Applying: ${m.name}`)
    db.exec('PRAGMA foreign_keys = OFF')
    try {
      const violationsBefore = foreignKeyViolations(db)
      db.exec('BEGIN')
      try {
        db.exec(m.sql)
        // Rows already broken before this migration are not its fault (a legacy database must still start)
        if (foreignKeyViolations(db) > violationsBefore) throw new Error('foreign key check failed')
        record.run(newId() as never, m.checksum as never, m.name as never)
        db.exec('COMMIT')
      } catch (err) {
        // Some errors (disk full, I/O) end the transaction themselves; the original error is what matters
        try { db.exec('ROLLBACK') } catch { /* already rolled back */ }
        throw new MigrationError('MIGRATION_FAILED', m.name,
          `Migration ${m.name} failed and was rolled back: ${err instanceof Error ? err.message : String(err)}`)
      }
    } finally {
      db.exec('PRAGMA foreign_keys = ON')
    }
    applied.push(m.name)
    log(`[Migration] ✓ Applied: ${m.name}`)
  }

  return { applied, checksumMismatches, retired }
}
