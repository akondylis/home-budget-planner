import { describe, expect, it, vi } from 'vitest'
import Database from 'better-sqlite3'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join } from 'path'

const paths = vi.hoisted(() => ({ db: '' }))
vi.mock('electron', () => ({ app: { isPackaged: false } }))
vi.mock('../user-data', () => ({ isPortable: () => false }))
vi.mock('../db/db-path', () => ({ get dbPath() { return paths.db } }))

import { backupDir, runMigrations } from '../db/migrate'
import {
  applyMigrations, migrationChecksum, MigrationError, newerThanBundled, pendingMigrations, readBundledMigrations,
  type BundledMigration,
} from '../db/migration-runner'
import { KEEP_PRE_MIGRATE_COPIES, writePreMigrateCopy } from '../db/startup-backup'

const MIGRATIONS = join(__dirname, '../../../prisma/migrations')
const bundled = readBundledMigrations(MIGRATIONS)
/** The last database shape before budgets, debts and rules rebuilt the tables */
const HOLDERS = '20261027225451_account_holders_cards'
const FUTURE = '99991231000000_future'

vi.setConfig({ testTimeout: 30_000 })

let n = 0
const newId = () => `id-${++n}`

function open(file = ':memory:'): Database.Database {
  const db = new Database(file)
  db.pragma('foreign_keys = ON')
  return db
}

const recorded = (db: Database.Database) =>
  db.prepare('SELECT migration_name AS name, checksum FROM "_prisma_migrations" ORDER BY migration_name').all() as { name: string; checksum: string }[]

function writeMigrations(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'home-budget-migrations-'))
  for (const [name, sql] of Object.entries(files)) {
    mkdirSync(join(dir, name))
    writeFileSync(join(dir, name, 'migration.sql'), sql)
  }
  return dir
}
const fake = (files: Record<string, string>): BundledMigration[] => readBundledMigrations(writeMigrations(files))

function recordFuture(db: Database.Database): void {
  db.prepare(`INSERT INTO "_prisma_migrations" (id, checksum, migration_name, applied_steps_count) VALUES ('x', 'y', ?, 1)`).run(FUTURE)
}

const OK = { '001_create': `CREATE TABLE "T" ("id" INTEGER PRIMARY KEY, "a" TEXT);\nINSERT INTO "T" VALUES (1, 'kept');` }
const BROKEN = { ...OK, '002_change': `ALTER TABLE "T" ADD COLUMN "b" TEXT;\nUPDATE "T" SET "a" = 'changed';\nSELECT * FROM "Missing";` }

describe('applyMigrations', () => {
  it('should build a fresh database and record each checksum, then apply nothing on a second run', () => {
    const db = open()
    expect(applyMigrations(db, bundled, newId).applied).toEqual(bundled.map(m => m.name))
    expect(recorded(db)).toEqual(bundled.map(m => ({ name: m.name, checksum: m.checksum })))
    expect(applyMigrations(db, bundled, newId).applied).toEqual([])
    expect(pendingMigrations(db, bundled)).toEqual([])
  })

  it('should keep accounts, transactions and categories when an older database catches up', () => {
    const db = open()
    const cut = bundled.findIndex(m => m.name === HOLDERS) + 1
    expect(cut).toBeGreaterThan(0)
    applyMigrations(db, bundled.slice(0, cut), newId)
    db.exec(`INSERT INTO "Account" ("id", "name", "kind", "openingDate", "updatedAt") VALUES ('a', 'Μισθοδοσία', 'CURRENT', 0, 0)`)
    db.exec(`INSERT INTO "Card" ("id", "accountId", "last4", "updatedAt") VALUES ('k', 'a', '1234', 0)`)
    db.exec(`INSERT INTO "Transaction" ("id", "accountId", "bookedAt", "amountCents", "updatedAt") VALUES ('t', 'a', 0, -1250, 0)`)
    db.exec(`INSERT INTO "Category" ("id", "name", "type", "updatedAt") VALUES ('c', 'Σούπερ μάρκετ', 'SPENDING', 0)`)

    expect(applyMigrations(db, bundled, newId).applied).toEqual(bundled.slice(cut).map(m => m.name))

    expect(db.prepare('SELECT "id", "name" FROM "Account"').all()).toEqual([{ id: 'a', name: 'Μισθοδοσία' }])
    expect(db.prepare('SELECT "accountId", "last4" FROM "Card"').all()).toEqual([{ accountId: 'a', last4: '1234' }])
    expect(db.prepare('SELECT "accountId", "amountCents" FROM "Transaction"').all()).toEqual([{ accountId: 'a', amountCents: -1250 }])
    expect(db.prepare('SELECT "name" FROM "Category"').all()).toEqual([{ name: 'Σούπερ μάρκετ' }])
    expect(db.pragma('foreign_key_check')).toEqual([])
  })

  it('should undo a failing migration completely and succeed once it is fixed', () => {
    const db = open()
    applyMigrations(db, fake(OK), newId)

    expect(() => applyMigrations(db, fake(BROKEN), newId))
      .toThrow(expect.objectContaining({ code: 'MIGRATION_FAILED', migration: '002_change' }))

    expect(db.prepare('SELECT * FROM "T"').all()).toEqual([{ id: 1, a: 'kept' }])
    expect(recorded(db).map(r => r.name)).toEqual(['001_create'])
    expect(db.pragma('foreign_keys', { simple: true })).toBe(1)

    const fixed = { ...OK, '002_change': 'ALTER TABLE "T" ADD COLUMN "b" TEXT;' }
    expect(applyMigrations(db, fake(fixed), newId).applied).toEqual(['002_change'])
  })

  it('should keep cascade children when a migration rebuilds the parent table', () => {
    const db = open()
    applyMigrations(db, fake({
      '001_tables': `CREATE TABLE "P" ("id" TEXT PRIMARY KEY);
        CREATE TABLE "C" ("id" TEXT PRIMARY KEY, "pid" TEXT NOT NULL REFERENCES "P" ("id") ON DELETE CASCADE);
        INSERT INTO "P" VALUES ('p'); INSERT INTO "C" VALUES ('c', 'p');`,
      // Prisma's table rebuild: its inline PRAGMA does nothing inside the runner's transaction
      '002_rebuild': `PRAGMA defer_foreign_keys=ON; PRAGMA foreign_keys=OFF;
        CREATE TABLE "new_P" ("id" TEXT PRIMARY KEY, "x" TEXT); INSERT INTO "new_P" ("id") SELECT "id" FROM "P";
        DROP TABLE "P"; ALTER TABLE "new_P" RENAME TO "P"; PRAGMA foreign_keys=ON; PRAGMA defer_foreign_keys=OFF;`,
    }), newId)
    expect(db.prepare('SELECT * FROM "C"').all()).toHaveLength(1)
  })

  it('should reject a migration that leaves broken references', () => {
    const db = open()
    expect(() => applyMigrations(db, fake({
      '001_tables': 'CREATE TABLE "P" ("id" TEXT PRIMARY KEY); CREATE TABLE "C" ("id" TEXT PRIMARY KEY, "pid" TEXT REFERENCES "P" ("id"));',
      '002_orphan': `INSERT INTO "C" VALUES ('c', 'missing');`,
    }), newId)).toThrow(/002_orphan/)
    expect(db.prepare('SELECT * FROM "C"').all()).toEqual([])
  })

  it('should fill the empty checksums of the earlier runner and only report a changed file', () => {
    const db = open()
    applyMigrations(db, bundled, newId)
    db.exec(`UPDATE "_prisma_migrations" SET checksum = ''`)
    db.prepare(`UPDATE "_prisma_migrations" SET checksum = 'edited' WHERE migration_name = ?`).run(bundled[3].name)

    expect(applyMigrations(db, bundled, newId)).toMatchObject({ applied: [], checksumMismatches: [bundled[3].name] })
    expect(recorded(db)[0].checksum).toBe(bundled[0].checksum)
    expect(recorded(db).filter(r => r.checksum === '')).toEqual([])
  })

  it('should refuse a database written by a newer version and apply nothing', () => {
    const db = open()
    applyMigrations(db, bundled.slice(0, 3), newId)
    recordFuture(db)
    expect(() => applyMigrations(db, bundled, newId))
      .toThrow(expect.objectContaining({ code: 'DB_NEWER_THAN_APP', migration: FUTURE }))
    expect(recorded(db)).toHaveLength(4)
  })

  it('should ignore an older migration that is no longer bundled', () => {
    expect(newerThanBundled([bundled[0].name, '20261026000001_retired', FUTURE], bundled)).toEqual([FUTURE])
  })

  it('should give the same checksum whatever the line endings', () => {
    expect(migrationChecksum('A;\r\nB;\r\n')).toBe(migrationChecksum('A;\nB;\n'))
  })
})

describe('runMigrations (start-up)', () => {
  /** An app database file created by the bundled `files` */
  function start(files: Record<string, string>): void {
    paths.db = join(mkdtempSync(join(tmpdir(), 'home-budget-start-')), 'home-budget.db')
    runMigrations(writeMigrations(files))
  }

  it('should write no copy for a new database or when nothing is pending', () => {
    start(OK)
    expect(runMigrations(writeMigrations(OK)).backupFile).toBeNull()
    expect(existsSync(backupDir())).toBe(false)
  })

  it('should copy the old data before it migrates', () => {
    start(OK)
    const next = { ...OK, '002_change': `UPDATE "T" SET "a" = 'changed';` }
    const { backupFile, applied } = runMigrations(writeMigrations(next))
    expect(applied).toEqual(['002_change'])
    expect(open(backupFile!).prepare('SELECT "a" FROM "T"').get()).toEqual({ a: 'kept' })
    expect(open(paths.db).prepare('SELECT "a" FROM "T"').get()).toEqual({ a: 'changed' })
  })

  it('should not migrate when the copy cannot be written', () => {
    start(OK)
    writeFileSync(join(dirname(paths.db), 'backups'), 'a file where the folder should be')
    let error: unknown
    try { runMigrations(writeMigrations({ ...OK, '002_change': `UPDATE "T" SET "a" = 'changed';` })) } catch (err) { error = err }
    expect(error).toBeInstanceOf(MigrationError)
    expect(error).toMatchObject({ code: 'BACKUP_FAILED' })
    expect(open(paths.db).prepare('SELECT "a" FROM "T"').get()).toEqual({ a: 'kept' })
  })

  it('should keep only the newest copies and leave the startup copies alone', () => {
    const dir = mkdtempSync(join(tmpdir(), 'home-budget-copies-'))
    writeFileSync(join(dir, 'startup-20260101-000000.db'), '')
    const db = open()
    for (let day = 1; day <= KEEP_PRE_MIGRATE_COPIES + 2; day++) writePreMigrateCopy(db, dir, new Date(2026, 11, day))
    expect(readdirSync(dir).sort()).toEqual([
      'pre-migrate-20261203-000000.db', 'pre-migrate-20261204-000000.db', 'pre-migrate-20261205-000000.db', 'startup-20260101-000000.db',
    ])
  })
})
