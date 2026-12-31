// What the backups remember between runs: `backup-settings.json` next to the database. Not in the
// database itself, because a restore would bring the old answers back, and not in localStorage,
// because the copy on quit is made by the main process.

import { existsSync, readFileSync } from 'fs'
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

export function readBackupState(): BackupState {
  let raw: unknown = {}
  try {
    if (existsSync(stateFile())) raw = JSON.parse(readFileSync(stateFile(), 'utf8'))
  } catch (err) {
    console.error('[BACKUP] Settings not readable, defaults used:', err)
  }
  const parsed = StateSchema.safeParse(raw)
  return parsed.success ? parsed.data : StateSchema.parse({})
}

export function updateBackupState(change: Partial<BackupState>): BackupState {
  const next = { ...readBackupState(), ...change }
  writeFileAtomic(stateFile(), JSON.stringify(next, null, 2))
  return next
}
