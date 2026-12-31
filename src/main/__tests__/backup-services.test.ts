import { beforeEach, describe, expect, it, vi } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join } from 'path'

const electron = vi.hoisted(() => ({
  app: { isPackaged: true, relaunch: vi.fn(), quit: vi.fn() },
  dialog: { showOpenDialog: vi.fn(), showMessageBoxSync: vi.fn(), showErrorBox: vi.fn() },
  shell: { openPath: vi.fn(async () => '') },
}))
vi.mock('electron', () => electron)
vi.mock('../user-data', () => ({ isPortable: () => false }))
vi.mock('../db/prisma', async () => (await import('./test-db')).createTestDb())
vi.mock('../db/db-path', async () => {
  const fs = await import('fs')
  const os = await import('os')
  const path = await import('path')
  return { dbPath: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hb-backup-service-')), 'home-budget.db') }
})

import { dbPath } from '../db/db-path'
import { sqlite } from '../db/prisma'
import { migrateAfterRestore } from '../db/restore'
import { recoverDamagedDatabase } from '../db/startup-recovery'
import { readBackupState, updateBackupState } from '../services/backup-state'
import {
  beginBackupSession,
  chooseBackupFolder,
  clearBackupFolder,
  createBackup,
  endBackupSession,
  getBackupOverview,
  openBackupFolder,
  pickBackupFile,
  previewBackup,
  restoreBackup,
  setRestoreOutcome,
} from '../services/backups'
import { computeBackupFailed } from '../services/notification-providers'

// The migrations are read from resources/ in a packaged build; here that is the repository
Object.defineProperty(process, 'resourcesPath', { value: join(__dirname, '../../..'), configurable: true })

const data = dirname(dbPath)
const local = join(data, 'backups')
const pick = (path: string | null) => electron.dialog.showOpenDialog.mockResolvedValueOnce({ canceled: path === null, filePaths: path ? [path] : [] })
const extraFolder = () => mkdtempSync(join(tmpdir(), 'hb-extra-'))

beforeEach(() => {
  for (const f of readdirSync(data)) rmSync(join(data, f), { recursive: true, force: true })
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('copies around a session', () => {
  it('should make one on quit and none at the next start after a normal close', () => {
    beginBackupSession()
    expect(getBackupOverview().items).toEqual([])
    endBackupSession()
    expect(getBackupOverview().items).toMatchObject([{ kind: 'auto', places: ['local'] }])
    rmSync(local, { recursive: true })
    beginBackupSession()
    expect(getBackupOverview().items).toEqual([])
  })

  it('should catch up at start when the last session never closed', () => {
    beginBackupSession()
    beginBackupSession()
    expect(getBackupOverview().items).toHaveLength(1)
  })

  it('should copy the restored data at once, so it is newer than the data left behind', () => {
    setRestoreOutcome({ ok: true, at: null, keptAsFile: false })
    beginBackupSession()
    setRestoreOutcome(null)
    expect(getBackupOverview().items).toMatchObject([{ kind: 'auto' }])
  })

  it('should not throw on quit when no copy can be written, and remember it until one works', () => {
    writeFileSync(local, 'a file where the folder should be')
    expect(() => endBackupSession()).not.toThrow()
    expect(getBackupOverview().localError).toBe('BACKUP_WRITE_FAILED')
    const since = readBackupState().localFailingSince
    endBackupSession()
    expect(readBackupState().localFailingSince).toBe(since)
    rmSync(local)
    createBackup('manual')
    expect(getBackupOverview().localError).toBeNull()
    expect(readBackupState().localFailingSince).toBeNull()
  })
})

describe('second folder', () => {
  it('should get a copy as soon as it is chosen, listed once with both places', async () => {
    const folder = extraFolder()
    pick(folder)
    expect(await chooseBackupFolder('t')).toBe(true)
    expect(readdirSync(folder)).toHaveLength(1)
    expect(getBackupOverview()).toMatchObject({ folder, folderAvailable: true, extraFailing: false, items: [{ places: ['local', 'extra'] }] })
    clearBackupFolder()
    expect(readdirSync(folder)).toHaveLength(1)
    expect(getBackupOverview().folder).toBeNull()
  })

  it('should keep the copy next to the data when the drive is away', () => {
    updateBackupState({ folder: join(tmpdir(), 'hb-unplugged-drive') })
    createBackup('auto')
    expect(getBackupOverview()).toMatchObject({ folderAvailable: false, extraFailing: true, localError: null, items: [{ places: ['local'] }] })
  })

  it('should refuse the folder the copies already go to, and change nothing when cancelled', async () => {
    mkdirSync(local)
    pick(local)
    await expect(chooseBackupFolder('t')).rejects.toThrow('BACKUP_SAME_FOLDER')
    pick(null)
    expect(await chooseBackupFolder('t')).toBe(false)
    expect(readBackupState().folder).toBeNull()
  })

  it('should survive a settings file that is not readable', () => {
    writeFileSync(join(data, 'backup-settings.json'), '{ not json')
    expect(readBackupState()).toEqual({ folder: null, sessionOpen: false, localError: null, localFailingSince: null, extraFailingSince: null })
    writeFileSync(join(data, 'backup-settings.json'), '{"folder":"X","sessionOpen":"yes","localFailingSince":5}')
    expect(readBackupState()).toMatchObject({ folder: 'X', sessionOpen: false, localFailingSince: null })
  })

  it('should open only the two known folders', async () => {
    await expect(openBackupFolder('C:/Windows')).rejects.toThrow('INVALID_INPUT')
    await expect(openBackupFolder('extra')).rejects.toThrow('BACKUP_FOLDER_MISSING')
  })
})

describe('restore', () => {
  it('should preview, stage and restart, and make no automatic copy on that quit', () => {
    createBackup('manual')
    const [{ id }] = getBackupOverview().items
    expect(previewBackup(id)).toMatchObject({ transactions: 0, currentTransactions: 0 })
    expect(readdirSync(data).filter(f => f.startsWith('restore-'))).toEqual([])
    restoreBackup(id)
    expect(electron.app.relaunch).toHaveBeenCalledOnce()
    expect(electron.app.quit).toHaveBeenCalledOnce()
    expect(existsSync(join(data, 'restore-staged.db'))).toBe(true)
    endBackupSession()
    expect(getBackupOverview().items).toHaveLength(1)
  })

  it('should take a picked file by its id only, never a path from the renderer', async () => {
    const file = join(extraFolder(), 'my budget.db')
    sqlite.exec(`VACUUM INTO '${file}'`)
    pick(file)
    const picked = await pickBackupFile({})
    expect(picked?.fileName).toBe('my budget.db')
    expect(previewBackup(picked?.id).transactions).toBe(0)
    for (const id of [file, `local:${file}`, 'local:../home-budget.db', 'extra:auto-20261231-100000.db', 7, null]) {
      expect(() => previewBackup(id), String(id)).toThrow('BACKUP_NOT_FOUND')
    }
  })

  it('should not restart when the copy is damaged', () => {
    mkdirSync(local)
    writeFileSync(join(local, 'auto-20261231-100000.db'), 'garbage '.repeat(500))
    expect(() => restoreBackup('local:auto-20261231-100000.db')).toThrow('BACKUP_UNREADABLE')
    expect(electron.app.relaunch).not.toHaveBeenCalled()
  })
})

describe('a damaged database at start', () => {
  const damage = () => writeFileSync(dbPath, 'garbage '.repeat(500))

  it('should say nothing for a new or sound database', () => {
    expect(recoverDamagedDatabase(dbPath, local, null)).toBe('ok')
    sqlite.exec(`VACUUM INTO '${dbPath}'`)
    expect(recoverDamagedDatabase(dbPath, local, null)).toBe('ok')
    expect(electron.dialog.showMessageBoxSync).not.toHaveBeenCalled()
  })

  it('should offer the newest copy that opens, also from the second folder', () => {
    const folder = extraFolder()
    sqlite.exec(`VACUUM INTO '${join(folder, 'auto-20261230-100000.db')}'`)
    mkdirSync(local)
    writeFileSync(join(local, 'auto-20261231-100000.db'), 'garbage '.repeat(500))
    damage()
    electron.dialog.showMessageBoxSync.mockReturnValueOnce(0)
    expect(recoverDamagedDatabase(dbPath, local, folder)).toMatchObject({ outcome: { ok: true, at: new Date(2026, 11, 30, 10).toISOString(), keptAsFile: true } })
    expect(recoverDamagedDatabase(dbPath, local, folder)).toBe('ok')
  })

  it('should offer the data left behind by a restore only when nothing else opens, and say so', () => {
    mkdirSync(local)
    sqlite.exec(`VACUUM INTO '${join(local, 'pre-restore-20261231-100000.db')}'`)
    damage()
    electron.dialog.showMessageBoxSync.mockReturnValue(1)
    recoverDamagedDatabase(dbPath, local, null)
    expect(electron.dialog.showMessageBoxSync.mock.lastCall![0].detail).toContain('before a restore')
    sqlite.exec(`VACUUM INTO '${join(local, 'auto-20261230-100000.db')}'`)
    recoverDamagedDatabase(dbPath, local, null)
    expect(electron.dialog.showMessageBoxSync.mock.lastCall![0].detail).toContain('30/12/2026')
    expect(electron.dialog.showMessageBoxSync.mock.lastCall![0].detail).not.toContain('before a restore')
    electron.dialog.showMessageBoxSync.mockReset()
  })

  it('should keep the damaged file even when a copy of it could be made', () => {
    mkdirSync(local)
    sqlite.exec(`VACUUM INTO '${join(local, 'auto-20261230-100000.db')}'`)
    sqlite.exec(`VACUUM INTO '${dbPath}'`)
    // A wrong count of free pages: the check reports it, a copy does not trip over it
    const bytes = readFileSync(dbPath)
    bytes.writeUInt32BE(7, 36)
    writeFileSync(dbPath, bytes)
    electron.dialog.showMessageBoxSync.mockReturnValueOnce(0)
    const applied = recoverDamagedDatabase(dbPath, local, null)
    if (typeof applied === 'string') throw new Error(applied)
    expect(readdirSync(local).some(f => f.startsWith('pre-restore-'))).toBe(true)
    expect(migrateAfterRestore(dbPath, applied, () => {})).toMatchObject({ ok: true, keptAsFile: true })
    const replaced = readdirSync(data).find(f => f.startsWith('home-budget.replaced-'))
    expect(readFileSync(join(data, replaced!)).equals(bytes)).toBe(true)
  })

  it('should change nothing when the user quits or no copy opens', () => {
    damage()
    expect(recoverDamagedDatabase(dbPath, local, null)).toBe('quit')
    expect(electron.dialog.showErrorBox).toHaveBeenCalledOnce()
    createBackup('auto')
    electron.dialog.showMessageBoxSync.mockReturnValueOnce(1)
    expect(recoverDamagedDatabase(dbPath, local, null)).toBe('quit')
    expect(readFileSync(dbPath, 'utf8')).toContain('garbage')
  })
})

describe('backup notifications', () => {
  const day = (d: number) => new Date(2026, 11, d, 10).toISOString()

  it('should warn at once about the main copies and after a week about the second folder', () => {
    expect(computeBackupFailed({ localFailingSince: null, extraFailingSince: null }, '2026-12-31')).toEqual([])
    expect(computeBackupFailed({ localFailingSince: day(31), extraFailingSince: day(25) }, '2026-12-31'))
      .toMatchObject([{ kind: 'backup-failed', params: { place: 'local', since: '2026-12-31' }, actions: [{ kind: 'openBackups' }] }])
    expect(computeBackupFailed({ localFailingSince: null, extraFailingSince: day(24) }, '2026-12-31'))
      .toMatchObject([{ params: { place: 'extra', since: '2026-12-24' } }])
  })
})
