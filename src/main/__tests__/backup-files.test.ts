import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Database from 'better-sqlite3'
import { randomUUID } from 'crypto'
import { accessSync, chmodSync, constants, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import {
  answerWithin,
  copyBackupTo,
  expiredAutoCopies,
  isDatabaseDamaged,
  KEEP_DAYS,
  KEEP_LATEST,
  KEEP_MONTHS,
  listBackupFiles,
  parseBackupName,
  readBackupFolder,
  stageBackup,
  writeBackup,
} from '../db/backup-files'
import { applyMigrations, readBundledMigrations } from '../db/migration-runner'
import { applyStagedRestore, commitStagedRestore, hasStagedRestore, migrateAfterRestore } from '../db/restore'

const BUNDLED = readBundledMigrations(join(__dirname, '../../../prisma/migrations'))
const NOW = new Date(2026, 11, 31, 18, 40, 5)

let dir: string
let backups: string
let live: string

/** A migrated database with one member per name, so its content can be told apart */
function makeDb(file: string, names: string[], migrations = BUNDLED): Database.Database {
  const db = new Database(file)
  applyMigrations(db, migrations, randomUUID)
  addMembers(db, names)
  return db
}
function addMembers(db: Database.Database, names: string[]) {
  for (const name of names) db.prepare('INSERT INTO "Member" (id, name, colour, "updatedAt") VALUES (?, ?, ?, 0)').run(randomUUID(), name, 'blue')
}
function members(file: string): string[] {
  const db = new Database(file, { readonly: true })
  try {
    return (db.prepare('SELECT name FROM "Member" ORDER BY name').all() as { name: string }[]).map(r => r.name)
  } finally {
    db.close()
  }
}
const code = (fn: () => unknown) => {
  try { fn() } catch (err) { return (err as Error).message }
  return 'did not throw'
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'hb-backup-'))
  backups = join(dir, 'backups')
  live = join(dir, 'home-budget.db')
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => vi.restoreAllMocks())

describe('names and the keep rule', () => {
  it('should read the kind and time, and refuse any other file name', () => {
    expect(parseBackupName('pre-restore-20261231-184005.db')).toEqual({ kind: 'pre-restore', at: NOW })
    for (const other of ['home-budget.db', 'auto-20261231-184005.db.tmp', '../auto-20261231-184005.db', 'auto-2026.db']) {
      expect(parseBackupName(other), other).toBeNull()
    }
  })

  it('should keep the newest few of one busy day and drop the rest of that day', () => {
    const names = ['08', '10', '12', '14', '16'].map(h => `auto-20261231-${h}0000.db`)
    expect(KEEP_LATEST).toBe(3)
    expect(expiredAutoCopies(names).sort()).toEqual(['auto-20261231-080000.db', 'auto-20261231-100000.db'])
  })

  it('should keep a copy a day, then the last one of each month, across a year change', () => {
    const names: string[] = []
    // Every day from 1 Sep 2025 to 31 Jan 2027
    for (let d = new Date(2025, 8, 1); d <= new Date(2027, 0, 31); d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
      const p = (n: number) => String(n).padStart(2, '0')
      names.push(`auto-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-200000.db`)
    }
    const expired = new Set(expiredAutoCopies(names))
    const kept = names.filter(n => !expired.has(n)).map(n => n.slice(5, 13))
    expect(kept.slice(-KEEP_DAYS)[0]).toBe('20270118')
    expect(kept.slice(0, -KEEP_DAYS)).toEqual([
      '20260228', '20260331', '20260430', '20260531', '20260630', '20260731',
      '20260831', '20260930', '20261031', '20261130', '20261231',
    ])
    // January 2027 is the twelfth month: its last copy is among the days
    expect(kept).toHaveLength(KEEP_DAYS + KEEP_MONTHS - 1)
  })

  it('should never call another kind or another file expired', () => {
    const others = Array.from({ length: 30 }, (_, i) => `manual-202601${String(i + 1).padStart(2, '0')}-100000.db`)
    expect(expiredAutoCopies([...others, 'holiday.db', 'auto-notes.txt'])).toEqual([])
  })
})

describe('writeBackup', () => {
  it('should include changes that are still in the WAL', () => {
    const db = makeDb(live, [])
    db.pragma('journal_mode = WAL')
    db.pragma('wal_autocheckpoint = 0')
    addMembers(db, ['Anna'])
    const name = writeBackup(db, backups, 'auto', NOW)
    db.close()
    expect(name).toBe('auto-20261231-184005.db')
    expect(members(join(backups, name))).toEqual(['Anna'])
    expect(readdirSync(backups)).toEqual([name])
  })

  it('should leave files that are not its own alone when it prunes', () => {
    mkdirSync(backups)
    for (const f of ['photo.jpg', 'home-budget.db', 'manual-20200101-100000.db', 'auto-20200101-100000.db']) writeFileSync(join(backups, f), 'x')
    for (let h = 10; h < 16; h++) writeFileSync(join(backups, `auto-20261230-${h}0000.db`), 'x')
    const db = makeDb(live, [])
    writeBackup(db, backups, 'auto', NOW)
    db.close()
    // The day's older copies go; 2020 is one of the newest twelve months in use
    expect(readdirSync(backups).sort()).toEqual([
      'auto-20200101-100000.db', 'auto-20261230-140000.db', 'auto-20261230-150000.db', 'auto-20261231-184005.db',
      'home-budget.db', 'manual-20200101-100000.db', 'photo.jpg',
    ])
  })

  it('should keep every older copy when the new one can not be made', () => {
    mkdirSync(backups)
    const old = Array.from({ length: 6 }, (_, i) => `auto-20261230-1${i}0000.db`)
    for (const f of old) writeFileSync(join(backups, f), 'x')
    writeFileSync(live, 'this is not a database, but it is long enough to be read as one '.repeat(20))
    const db = new Database(live)
    expect(code(() => writeBackup(db, backups, 'auto', NOW))).toBe('BACKUP_SOURCE_DAMAGED')
    db.close()
    expect(readdirSync(backups).sort()).toEqual(old)
  })

  it('should say when the folder can not be written', () => {
    writeFileSync(backups, 'a file where the folder should be')
    const db = makeDb(live, [])
    expect(code(() => writeBackup(db, backups, 'auto', NOW))).toBe('BACKUP_WRITE_FAILED')
    db.close()
  })
})

describe('copyBackupTo', () => {
  it('should not create a missing second folder', () => {
    const file = join(dir, 'auto-20261231-184005.db')
    writeFileSync(file, 'x')
    const away = join(dir, 'unplugged')
    expect(code(() => copyBackupTo(file, 'auto-20261231-184005.db', away, 'auto'))).toBe('BACKUP_WRITE_FAILED')
    expect(existsSync(away)).toBe(false)
  })
})

describe('isDatabaseDamaged', () => {
  it('should tell a sound, a new and a damaged file apart', () => {
    expect(isDatabaseDamaged(live)).toBe(false)
    expect(existsSync(live)).toBe(false)
    makeDb(live, ['Anna']).close()
    expect(isDatabaseDamaged(live)).toBe(false)

    const bytes = readFileSync(live)
    bytes.fill(0x5a, 4096, 4096 * 6)
    writeFileSync(live, bytes)
    expect(isDatabaseDamaged(live)).toBe(true)

    writeFileSync(live, 'garbage '.repeat(500))
    expect(isDatabaseDamaged(live)).toBe(true)
  })
})

describe('stageBackup', () => {
  const target = () => join(dir, 'restore-check.db')

  it('should fold in a WAL left beside the file and never change the original', () => {
    const db = makeDb(live, [])
    db.pragma('journal_mode = WAL')
    db.pragma('wal_autocheckpoint = 0')
    addMembers(db, ['Anna'])
    const before = readFileSync(live)
    expect(stageBackup(live, target(), BUNDLED)).toBe(0)
    expect(members(target())).toEqual(['Anna'])
    expect(readFileSync(live).equals(before)).toBe(true)
    db.close()
  })

  it('should tell a copy that could not be made from a damaged backup', () => {
    makeDb(live, []).close()
    writeFileSync(join(dir, 'file'), 'x')
    expect(code(() => stageBackup(live, join(dir, 'file', 'restore-check.db'), BUNDLED))).toBe('BACKUP_CHECK_FAILED')
  })

  it('should make a writable copy of a read-only backup, and clear away one left read-only', () => {
    const source = join(dir, 'protected.db')
    makeDb(source, ['Anna']).close()
    chmodSync(source, 0o444)
    copyFileSync(source, target())
    chmodSync(target(), 0o444)
    stageBackup(source, target(), BUNDLED)
    const db = new Database(target())
    db.pragma('journal_mode = WAL')
    addMembers(db, ['Nikos'])
    db.close()
    expect(members(target())).toEqual(['Anna', 'Nikos'])
    expect(() => accessSync(source, constants.W_OK)).toThrow()
    chmodSync(source, 0o600)
  })

  it('should undo a write that was cut off, from the journal left beside the file', () => {
    const db = makeDb(live, [])
    db.transaction(() => addMembers(db, Array.from({ length: 400 }, (_, i) => `Before ${i}`)))()
    db.pragma('journal_mode = DELETE')
    // A tiny cache makes the open transaction reach the file, as when a stick is pulled out mid-save
    db.pragma('cache_size = 1')
    db.exec('BEGIN')
    db.prepare('UPDATE "Member" SET name = ?').run('Half written')
    const pulled = join(dir, 'pulled.db')
    copyFileSync(live, pulled)
    copyFileSync(`${live}-journal`, `${pulled}-journal`)
    db.exec('ROLLBACK')
    db.close()
    expect(readFileSync(pulled).includes('Half written')).toBe(true)

    stageBackup(pulled, target(), BUNDLED)
    const names = members(target())
    expect(names).toHaveLength(400)
    expect(names).not.toContain('Half written')
    expect(existsSync(`${pulled}-journal`)).toBe(true)
  })

  it('should refuse a damaged file, another program\'s database and one from a newer version', () => {
    const file = join(dir, 'picked.db')
    writeFileSync(file, 'garbage '.repeat(500))
    expect(code(() => stageBackup(file, target(), BUNDLED))).toBe('BACKUP_UNREADABLE')
    expect(code(() => stageBackup(join(dir, 'missing.db'), target(), BUNDLED))).toBe('BACKUP_UNREADABLE')

    const other = new Database(join(dir, 'other.db'))
    other.exec('CREATE TABLE notes (id INTEGER)')
    other.close()
    expect(code(() => stageBackup(join(dir, 'other.db'), target(), BUNDLED))).toBe('BACKUP_NOT_HOME_BUDGET')

    makeDb(live, []).close()
    expect(code(() => stageBackup(live, target(), BUNDLED.slice(0, -1)))).toBe('BACKUP_NEWER_THAN_APP')
    expect(existsSync(target())).toBe(false)
  })
})

describe('restore on the next start', () => {
  function stageOf(names: string[], migrations = BUNDLED) {
    const source = join(dir, 'source.db')
    makeDb(source, names, migrations).close()
    const check = join(dir, 'restore-check.db')
    stageBackup(source, check, BUNDLED)
    commitStagedRestore(live, check, NOW.toISOString())
  }

  it('should do nothing without a staged file', () => {
    expect(applyStagedRestore(live, backups, NOW)).toBeNull()
  })

  it('should swap the data, drop the old WAL and keep the replaced data as a copy', () => {
    // As after a crash: the newest row is only in the WAL
    const writer = makeDb(join(dir, 'crashed.db'), [])
    writer.pragma('journal_mode = WAL')
    writer.pragma('wal_autocheckpoint = 0')
    addMembers(writer, ['Current'])
    writeFileSync(live, readFileSync(join(dir, 'crashed.db')))
    writeFileSync(`${live}-wal`, readFileSync(join(dir, 'crashed.db-wal')))
    writer.close()
    stageOf(['Old'])

    const applied = applyStagedRestore(live, backups, NOW)
    expect(migrateAfterRestore(live, applied, () => {})).toEqual({ ok: true, at: NOW.toISOString(), keptAsFile: false })
    expect(members(live)).toEqual(['Old'])
    expect(members(join(backups, 'pre-restore-20261231-184005.db'))).toEqual(['Current'])
    expect(hasStagedRestore(live)).toBe(false)
    expect(readdirSync(dir).filter(f => f.startsWith('home-budget') || f.startsWith('restore-'))).toEqual(['home-budget.db'])
  })

  it('should bring an older backup up to date with the normal migrations', () => {
    makeDb(live, ['Current']).close()
    stageOf(['Old'], BUNDLED.slice(0, -2))
    applyStagedRestore(live, backups, NOW)
    const db = new Database(live)
    expect(applyMigrations(db, BUNDLED, randomUUID).applied).toEqual(BUNDLED.slice(-2).map(m => m.name))
    db.close()
    expect(members(live)).toEqual(['Old'])
  })

  it('should keep the replaced file itself when it is damaged', () => {
    writeFileSync(live, 'garbage '.repeat(500))
    stageOf(['Old'])
    expect(applyStagedRestore(live, backups, NOW)).toMatchObject({ outcome: { ok: true, keptAsFile: true } })
    expect(members(live)).toEqual(['Old'])
    expect(readFileSync(join(dir, 'home-budget.replaced-20261231-184005.db'), 'utf8')).toContain('garbage')
  })

  it('should leave the data as it was when the file can not be replaced', () => {
    const db = makeDb(live, ['Current'])
    stageOf(['Old'])
    // Something is already in the way of the rename, whatever the platform
    mkdirSync(join(dir, 'home-budget.replaced-20261231-184005.db', 'inside'), { recursive: true })
    db.close()
    expect(applyStagedRestore(live, backups, NOW)).toEqual({ outcome: { ok: false, at: NOW.toISOString(), keptAsFile: false }, replaced: null })
    expect(members(live)).toEqual(['Current'])
    expect(hasStagedRestore(live)).toBe(false)
  })

  it('should go back to the replaced data when the restored data can not be brought up to date', () => {
    makeDb(live, ['Current']).close()
    stageOf(['Old'])
    const applied = applyStagedRestore(live, backups, NOW)
    const migrate = vi.fn(() => { if (members(live).includes('Old')) throw new Error('MIGRATION_FAILED') })
    expect(migrateAfterRestore(live, applied, migrate)).toEqual({ ok: false, at: NOW.toISOString(), keptAsFile: false })
    expect(migrate).toHaveBeenCalledTimes(2)
    expect(members(live)).toEqual(['Current'])
    expect(readdirSync(dir).filter(f => f.startsWith('home-budget') || f.startsWith('restore-'))).toEqual(['home-budget.db'])
  })

  it('should report the first error when the replaced data does not open either, and still have that file', () => {
    writeFileSync(live, 'garbage '.repeat(500))
    stageOf(['Old'])
    const applied = applyStagedRestore(live, backups, NOW)
    let run = 0
    expect(code(() => migrateAfterRestore(live, applied, () => { throw new Error(`error ${++run}`) }))).toBe('error 1')
    expect(readFileSync(live, 'utf8')).toContain('garbage')
  })
})

describe('listBackupFiles', () => {
  it('should not wait for a folder that never answers', async () => {
    expect(await answerWithin(new Promise(() => {}), 'away', 20)).toBe('away')
    expect(await answerWithin(Promise.reject(new Error('gone')), 'away')).toBe('away')
    expect(await readBackupFolder(join(dir, 'nowhere'))).toBeNull()
  })

  it('should list copies newest first and give nothing for a folder that is away', async () => {
    mkdirSync(backups)
    for (const f of ['startup-20261230-100000.db', 'auto-20261231-100000.db', 'notes.txt', 'auto-20261231-110000.db.tmp']) writeFileSync(join(backups, f), 'xy')
    expect(listBackupFiles(backups).map(f => [f.kind, f.sizeBytes])).toEqual([['auto', 2], ['startup', 2]])
    expect((await readBackupFolder(backups))?.map(f => f.name).sort()).toEqual(['auto-20261231-100000.db', 'startup-20261230-100000.db'])
    expect(listBackupFiles(join(dir, 'nowhere'))).toEqual([])
  })
})
