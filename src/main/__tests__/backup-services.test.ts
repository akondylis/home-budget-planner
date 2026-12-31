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
// The settings file, locked by another program or on a full disk; and backups there is no room to check
const settings = vi.hoisted(() => ({ locked: false, full: false }))
const noRoomFor = vi.hoisted(() => ({ name: null as string | null }))
vi.mock('fs', async original => {
  const real = await original<typeof import('fs')>()
  const fail = (code: string) => { throw Object.assign(new Error(code), { code }) }
  const readFileSync = (...a: Parameters<typeof real.readFileSync>) =>
    settings.locked && String(a[0]).endsWith('backup-settings.json') ? fail('EBUSY') : real.readFileSync(...a)
  const writeFileSync = (...a: Parameters<typeof real.writeFileSync>) =>
    settings.full && String(a[0]).endsWith('backup-settings.json.tmp') ? fail('ENOSPC') : real.writeFileSync(...a)
  const copyFileSync = (...a: Parameters<typeof real.copyFileSync>) =>
    noRoomFor.name && String(a[0]).includes(noRoomFor.name) ? fail('ENOSPC') : real.copyFileSync(...a)
  return { ...real, default: real, readFileSync, writeFileSync, copyFileSync }
})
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
  getBackupHealth,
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
  it('should make one on quit and none at the next start after a normal close', async () => {
    await beginBackupSession()
    expect((await getBackupOverview()).items).toEqual([])
    await endBackupSession()
    expect((await getBackupOverview()).items).toMatchObject([{ kind: 'auto', places: ['local'] }])
    rmSync(local, { recursive: true })
    await beginBackupSession()
    expect((await getBackupOverview()).items).toEqual([])
  })

  it('should catch up at start when the last session never closed', async () => {
    await beginBackupSession()
    await beginBackupSession()
    expect((await getBackupOverview()).items).toHaveLength(1)
  })

  it('should copy the restored data at once, so it is newer than the data left behind', async () => {
    setRestoreOutcome({ ok: true, at: null, keptAsFile: false })
    await beginBackupSession()
    setRestoreOutcome(null)
    expect((await getBackupOverview()).items).toMatchObject([{ kind: 'auto' }])
  })

  it('should not throw on quit when no copy can be written, and remember it until one works', async () => {
    writeFileSync(local, 'a file where the folder should be')
    await expect(endBackupSession()).resolves.toBeUndefined()
    expect((await getBackupOverview()).localError).toBe('BACKUP_WRITE_FAILED')
    const since = readBackupState().localFailingSince
    await endBackupSession()
    expect(readBackupState().localFailingSince).toBe(since)
    rmSync(local)
    await createBackup('manual')
    expect((await getBackupOverview()).localError).toBeNull()
    expect(readBackupState().localFailingSince).toBeNull()
  })
})

describe('second folder', () => {
  it('should get a copy as soon as it is chosen, listed once with both places', async () => {
    const folder = extraFolder()
    pick(folder)
    expect(await chooseBackupFolder('t')).toBe(true)
    expect(readdirSync(folder)).toHaveLength(1)
    expect(await getBackupOverview()).toMatchObject({ folder, folderAvailable: true, extraFailing: false, items: [{ places: ['local', 'extra'] }] })
    clearBackupFolder()
    expect(readdirSync(folder)).toHaveLength(1)
    expect((await getBackupOverview()).folder).toBeNull()
  })

  it('should keep the copy next to the data when the drive is away', async () => {
    updateBackupState({ folder: join(tmpdir(), 'hb-unplugged-drive') })
    await createBackup('auto')
    expect(await getBackupOverview()).toMatchObject({ folderAvailable: false, extraFailing: true, localError: null, items: [{ places: ['local'] }] })
  })

  it('should refuse the folder the copies already go to, and change nothing when cancelled', async () => {
    mkdirSync(local)
    pick(local)
    await expect(chooseBackupFolder('t')).rejects.toThrow('BACKUP_SAME_FOLDER')
    pick(null)
    expect(await chooseBackupFolder('t')).toBe(false)
    expect(readBackupState().folder).toBeNull()
  })

  it('should survive a settings file that is not readable', async () => {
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

describe('settings that can not be read or written for a moment', () => {
  it('should not forget the second folder when the file is locked', async () => {
    const folder = extraFolder()
    updateBackupState({ folder })
    settings.locked = true
    try {
      expect(readBackupState().folder).toBe(folder)
      await beginBackupSession()
      expect(() => updateBackupState({ sessionOpen: true })).toThrow('EBUSY')
    } finally {
      settings.locked = false
    }
    expect(JSON.parse(readFileSync(join(data, 'backup-settings.json'), 'utf8')).folder).toBe(folder)
    updateBackupState({})
    expect(readBackupState()).toMatchObject({ folder, sessionOpen: true })
  })

  it('should tell the real error on a full disk, and warn although it can not be saved', async () => {
    writeFileSync(local, 'a file where the folder should be')
    settings.full = true
    try {
      await expect(createBackup('manual')).rejects.toThrow('BACKUP_WRITE_FAILED')
      expect((await getBackupOverview()).localError).toBe('BACKUP_WRITE_FAILED')
      expect(getBackupHealth().localFailingSince).not.toBeNull()
    } finally {
      settings.full = false
    }
    rmSync(local)
    await createBackup('manual')
    expect(getBackupHealth().localFailingSince).toBeNull()
  })
})

describe('restore', () => {
  it('should use the copy in the second folder when the one next to the data is damaged or gone', async () => {
    updateBackupState({ folder: extraFolder() })
    const name = await createBackup('manual')
    writeFileSync(join(local, name), 'garbage '.repeat(500))
    expect(previewBackup(`local:${name}`).transactions).toBe(0)
    rmSync(join(local, name))
    restoreBackup(`local:${name}`)
    expect(electron.app.relaunch).toHaveBeenCalledOnce()
    updateBackupState({ folder: null })
    expect(() => previewBackup(`local:${name}`)).toThrow('BACKUP_NOT_FOUND')
  })

  it('should preview, stage and restart, and make no automatic copy on that quit', async () => {
    await createBackup('manual')
    const [{ id }] = (await getBackupOverview()).items
    expect(previewBackup(id)).toMatchObject({ transactions: 0, currentTransactions: 0 })
    expect(readdirSync(data).filter(f => f.startsWith('restore-'))).toEqual([])
    restoreBackup(id)
    expect(electron.app.relaunch).toHaveBeenCalledOnce()
    expect(electron.app.quit).toHaveBeenCalledOnce()
    expect(existsSync(join(data, 'restore-staged.db'))).toBe(true)
    await endBackupSession()
    expect((await getBackupOverview()).items).toHaveLength(1)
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

  it('should not restart when the copy is damaged', async () => {
    mkdirSync(local)
    writeFileSync(join(local, 'auto-20261231-100000.db'), 'garbage '.repeat(500))
    expect(() => restoreBackup('local:auto-20261231-100000.db')).toThrow('BACKUP_UNREADABLE')
    expect(electron.app.relaunch).not.toHaveBeenCalled()
  })
})

describe('a damaged database at start', () => {
  const damage = () => writeFileSync(dbPath, 'garbage '.repeat(500))

  it('should say nothing for a new or sound database', async () => {
    expect(recoverDamagedDatabase(dbPath, local, null)).toBe('ok')
    sqlite.exec(`VACUUM INTO '${dbPath}'`)
    expect(recoverDamagedDatabase(dbPath, local, null)).toBe('ok')
    expect(electron.dialog.showMessageBoxSync).not.toHaveBeenCalled()
  })

  it('should offer the newest copy that opens, also from the second folder', async () => {
    const folder = extraFolder()
    sqlite.exec(`VACUUM INTO '${join(folder, 'auto-20261230-100000.db')}'`)
    mkdirSync(local)
    writeFileSync(join(local, 'auto-20261231-100000.db'), 'garbage '.repeat(500))
    damage()
    electron.dialog.showMessageBoxSync.mockReturnValueOnce(0)
    expect(recoverDamagedDatabase(dbPath, local, folder)).toMatchObject({ outcome: { ok: true, at: new Date(2026, 11, 30, 10).toISOString(), keptAsFile: true } })
    expect(recoverDamagedDatabase(dbPath, local, folder)).toBe('ok')
  })

  it('should offer the data left behind by a restore only when nothing else opens, and say so', async () => {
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

  it('should keep the damaged file even when a copy of it could be made', async () => {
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

  it('should not call the backups damaged when they could not be checked', async () => {
    await createBackup('auto')
    damage()
    noRoomFor.name = 'auto-'
    try {
      expect(recoverDamagedDatabase(dbPath, local, null)).toBe('quit')
      expect(electron.dialog.showErrorBox.mock.lastCall![1]).toContain('could not be checked')
      // An older one that opens is offered, with a word about the other
      sqlite.exec(`VACUUM INTO '${join(local, 'manual-20200101-100000.db')}'`)
      electron.dialog.showMessageBoxSync.mockReturnValueOnce(1)
      recoverDamagedDatabase(dbPath, local, null)
      expect(electron.dialog.showMessageBoxSync.mock.lastCall![0].detail).toContain('Another backup could not be checked')
    } finally {
      noRoomFor.name = null
    }
  })

  it('should change nothing when the user quits or no copy opens', async () => {
    damage()
    expect(recoverDamagedDatabase(dbPath, local, null)).toBe('quit')
    expect(electron.dialog.showErrorBox).toHaveBeenCalledOnce()
    await createBackup('auto')
    electron.dialog.showMessageBoxSync.mockReturnValueOnce(1)
    expect(recoverDamagedDatabase(dbPath, local, null)).toBe('quit')
    expect(readFileSync(dbPath, 'utf8')).toContain('garbage')
  })
})

describe('backup notifications', () => {
  const day = (d: number) => new Date(2026, 11, d, 10).toISOString()

  it('should warn at once about the main copies and after a week about the second folder', async () => {
    expect(computeBackupFailed({ localFailingSince: null, extraFailingSince: null }, '2026-12-31')).toEqual([])
    expect(computeBackupFailed({ localFailingSince: day(31), extraFailingSince: day(25) }, '2026-12-31'))
      .toMatchObject([{ kind: 'backup-failed', params: { place: 'local', since: '2026-12-31' }, actions: [{ kind: 'openBackups' }] }])
    expect(computeBackupFailed({ localFailingSince: null, extraFailingSince: day(24) }, '2026-12-31'))
      .toMatchObject([{ params: { place: 'extra', since: '2026-12-24' } }])
  })
})
