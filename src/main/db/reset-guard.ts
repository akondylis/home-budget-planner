/**
 * `npm run db:reset` (scripts/db-reset.ts) wipes a database with `prisma migrate reset --force`.
 * prisma.config.ts follows DATABASE_URL, so the reset only runs on the Prisma CLI database
 * (prisma/dev.db) or a database inside the OS temp folder; a user's database is never a target.
 */
import { realpathSync } from 'fs'
import { tmpdir } from 'os'
import { isAbsolute, relative, resolve } from 'path'

/** File path of a `file:` URL, resolved against `baseDir` (where prisma.config.ts lives) */
export function sqliteUrlPath(url: string, baseDir: string): string | null {
  if (!url.startsWith('file:')) return null
  const path = url.slice('file:'.length).split('?')[0]
  return isAbsolute(path) ? resolve(path) : resolve(baseDir, path)
}

const inside = (dir: string, path: string) => {
  const rel = relative(dir, path)
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel)
}

const samePath = (a: string, b: string) =>
  process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b

/** The OS temp folder as given and in full: Windows may give its short form (`C:\\Users\\NAME~1\\…`) */
export function tempDirs(temp: string = tmpdir()): string[] {
  return [...new Set([temp, realpathSync.native(temp)])]
}

/** Why the reset must not run on `url`, or null when the target is the dev or a temp database */
export function resetRefusal(url: string, baseDir: string, devDbPath: string, temps: string[]): string | null {
  const path = sqliteUrlPath(url, baseDir)
  if (!path) return `not a SQLite file URL: ${url}`
  if (samePath(path, resolve(devDbPath))) return null
  if (temps.some(dir => inside(resolve(dir), path))) return null
  return `refusing to reset ${path}: only prisma/dev.db or a database in ${temps.join(' / ')} may be reset ` +
    '(the app database in userData / HomeBudget-data is never reset; unset DATABASE_URL)'
}
