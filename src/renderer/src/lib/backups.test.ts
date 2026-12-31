import { describe, expect, it } from 'vitest'
import { formatFileSize, lastBackupAt } from './backups'
import type { BackupItem } from '../../../shared/backups'

describe('formatFileSize', () => {
  it('should use KB below one MB and the decimal mark of the language above it', () => {
    expect(formatFileSize(200, 'el')).toBe('1 KB')
    expect(formatFileSize(340 * 1024, 'el')).toBe('340 KB')
    expect(formatFileSize(1.25 * 1024 * 1024, 'el')).toBe('1,3 MB')
    expect(formatFileSize(1.25 * 1024 * 1024, 'en')).toBe('1.3 MB')
  })
})

describe('lastBackupAt', () => {
  const item = (kind: BackupItem['kind'], at: string): BackupItem => ({ id: at, kind, at, sizeBytes: 1, places: ['local'] })

  it('should skip copies kept before a restore, which hold the data that was replaced', () => {
    expect(lastBackupAt([item('pre-restore', '3'), item('auto', '2'), item('manual', '1')])).toBe('2')
    expect(lastBackupAt([item('startup', '1')])).toBeNull()
  })
})
