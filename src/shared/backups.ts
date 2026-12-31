// Backups (roadmap #14): what the main process tells Settings › Data about the copies of the database.

export type BackupKind = 'auto' | 'manual' | 'pre-restore' | 'startup' | 'pre-migrate'
/** `local` = backups/ next to the database, `extra` = the second folder the user chose */
export type BackupPlace = 'local' | 'extra'

export interface BackupItem {
  /** `<place>:<file name>`; the renderer never sends a path */
  id: string
  kind: BackupKind
  /** When the copy was made (ISO) */
  at: string
  sizeBytes: number
  /** Every folder that holds this copy */
  places: BackupPlace[]
}

export interface BackupOverview {
  /** Newest first */
  items: BackupItem[]
  /** Second folder, or null when none is chosen */
  folder: string | null
  folderAvailable: boolean
  /** Error code of the last copy next to the database, or null when it worked */
  localError: string | null
  /** The last copy to the second folder failed */
  extraFailing: boolean
  /** Outcome of the restore this start began with, or null */
  restored: RestoreOutcome | null
}

export interface RestoreOutcome {
  ok: boolean
  /** Time of the restored copy (ISO), when known */
  at: string | null
  /** The replaced data could not be copied (damaged, no space): its file itself was kept in the data folder */
  keptAsFile: boolean
}

export interface PickedBackup {
  id: string
  fileName: string
}

/** What a restore would bring back, checked before the user confirms */
export interface BackupPreview {
  id: string
  /** When the copy was made or, for a picked file, last changed (ISO) */
  at: string
  transactions: number
  currentTransactions: number
}

/** The second folder may be away (an unplugged drive) this long before the bell says so */
export const EXTRA_FOLDER_GRACE_DAYS = 7

export interface BackupHealth {
  /** Since when copies next to the database fail (ISO), or null */
  localFailingSince: string | null
  /** Since when copies to the second folder fail (ISO), or null */
  extraFailingSince: string | null
}
