// Settings → Data → Backups: what the list shows.
import type { BackupItem } from '../../../shared/backups'

/** Rows shown before "All (n)" */
export const BACKUPS_SHOWN = 5

/** File size in the app language: "340 KB", "1,2 MB" */
export function formatFileSize(bytes: number, lang: string): string {
  const locale = lang.startsWith('en') ? 'en-GB' : 'el-GR'
  const mb = bytes / (1024 * 1024)
  if (mb < 1) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${mb.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} MB`
}

/** Newest copy of today's data: a copy kept before a restore or an update holds older data by design */
export function lastBackupAt(items: BackupItem[]): string | null {
  return items.find(i => i.kind === 'auto' || i.kind === 'manual')?.at ?? null
}
