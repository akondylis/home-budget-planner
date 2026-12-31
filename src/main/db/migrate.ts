import Database from 'better-sqlite3'
import { dbPath } from './db-path'
import { applyJournalPragmas } from './pragmas'
import { applyMigrations, MigrationError, pendingMigrations, readBundledMigrations, type MigrationReport } from './migration-runner'
import { writePreMigrateCopy } from './startup-backup'
import { existsSync, mkdirSync } from 'fs'
import { dirname, join } from 'path'
import { app } from 'electron'
import { randomUUID } from 'crypto'

export function getMigrationsDir(): string {
  return app.isPackaged
    ? join(process.resourcesPath, 'prisma/migrations')
    : join(__dirname, '../../prisma/migrations')
}

/** Where the pre-migrate copies go: `backups/` next to the database */
export function backupDir(): string {
  return join(dirname(dbPath), 'backups')
}

export interface StartupMigrationReport extends MigrationReport {
  /** Copy written before migrating, or null when nothing was pending or the database was new */
  backupFile: string | null
}

/**
 * Applies pending migrations before the window opens and before any other connection. An existing
 * database with pending migrations is copied to `backups/` first; no copy, no migration.
 * Throws MigrationError (see migration-runner.ts): the data is then unchanged and the caller stops.
 */
export function runMigrations(migrationsDir: string = getMigrationsDir()): StartupMigrationReport {
  mkdirSync(dirname(dbPath), { recursive: true })
  const fresh = !existsSync(dbPath)
  const bundled = readBundledMigrations(migrationsDir)

  const db = new Database(dbPath)
  try {
    applyJournalPragmas(db)

    let backupFile: string | null = null
    if (!fresh && pendingMigrations(db, bundled).length > 0) {
      try {
        backupFile = writePreMigrateCopy(db, backupDir())
      } catch (err) {
        throw new MigrationError('BACKUP_FAILED', null,
          `Copy before migrating failed: ${err instanceof Error ? err.message : String(err)}`)
      }
      console.log(`[Migration] Copy before migrating: ${backupFile}`)
    }

    const report = applyMigrations(db, bundled, randomUUID, line => console.log(line))
    if (report.retired.length > 0) {
      console.warn(`[Migration] Retired migrations recorded (ignored): ${report.retired.join(', ')}`)
    }
    if (report.checksumMismatches.length > 0) {
      console.warn(`[Migration] Changed since applied (ignored): ${report.checksumMismatches.join(', ')}`)
    }
    console.log(`✓ Migrations completed (${report.applied.length} applied)`)
    return { ...report, backupFile }
  } finally {
    db.close()
  }
}
