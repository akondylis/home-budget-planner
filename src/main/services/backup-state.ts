// What the backups remember between runs: `backup-settings.json` next to the database. Not in the
// database itself, because a restore would bring the old answers back, and not in localStorage,
// because the copy on quit is made by the main process.

import { readFileSync } from 'fs'
import { dirname, join } from 'path'
import { z } from 'zod'
import { dbPath } from '../db/db-path'
import { writeFileAtomic } from '../db/backup-files'

const isoOrNull = z.string().datetime().nullable().catch(null)

// Every field falls back on its own, so one bad value never drops the chosen folder
const StateSchema = z.object({
  /** Second folder for the copies */
  folder: z.string().min(1).nullable().catch(null),
  /** True while the app runs; still true at start = it did not close normally */
  sessionOpen: z.boolean().catch(false),
  localError: z.string().nullable().catch(null),
  localFailingSince: isoOrNull,
  extraFailingSince: isoOrNull,
})

export type BackupState = z.infer<typeof StateSchema>

const stateFile = () => join(dirname(dbPath), 'backup-settings.json')

/** What the file last said, for when it can't be read for a moment (antivirus, a sync tool) */
let lastRead: BackupState | null = null
/** Changes that could not be written (a full disk), kept for this session until a later write takes them along */
let unsaved: Partial<BackupState> = {}

/** Defaults for a missing or broken file. Any other read error is thrown: the file is still good. */
function readFile(): BackupState {
  let text: string
  try {
    text = readFileSync(stateFile(), 'utf8')
  } catch (err) {
    if ((err as { code?: unknown }).code !== 'ENOENT') throw err
    text = '{}'
  }
  let raw: unknown = {}
  try {
    raw = JSON.parse(text)
  } catch (err) {
    console.error('[BACKUP] Settings are broken, defaults used:', err)
  }
  const parsed = StateSchema.safeParse(raw)
  lastRead = parsed.success ? parsed.data : StateSchema.parse({})
  return lastRead
}

export function readBackupState(): BackupState {
  let state: BackupState
  try {
    state = readFile()
  } catch (err) {
    console.error('[BACKUP] Settings not readable for now:', err)
    state = lastRead ?? StateSchema.parse({})
  }
  return { ...state, ...unsaved }
}

/** Throws when the file can't be read or written; it is then left as it was, never replaced by defaults */
export function updateBackupState(change: Partial<BackupState>): BackupState {
  const next = { ...readFile(), ...unsaved, ...change }
  writeFileAtomic(stateFile(), JSON.stringify(next, null, 2))
  unsaved = {}
  lastRead = next
  return next
}

/** updateBackupState for what the app notes by itself: never throws, and holds even when the disk is full */
export function noteBackupState(change: Partial<BackupState>): void {
  try {
    updateBackupState(change)
  } catch (err) {
    console.error('[BACKUP] Settings not saved:', err)
    unsaved = { ...unsaved, ...change }
  }
}
