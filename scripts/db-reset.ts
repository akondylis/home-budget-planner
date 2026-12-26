/**
 * Guarded `prisma migrate reset --force` for development: runs only when the target (DATABASE_URL, or
 * prisma/dev.db as in prisma.config.ts) is prisma/dev.db or a database in the OS temp folder.
 *
 * Usage: npm run db:reset
 */
import { spawnSync } from 'child_process'
import { join, resolve } from 'path'
import { resetRefusal, sqliteUrlPath, tempDirs } from '../src/main/db/reset-guard'

const APP_DIR = resolve(__dirname, '..')
const DEV_DB = join(APP_DIR, 'prisma', 'dev.db')
const url = process.env.DATABASE_URL || `file:${DEV_DB}`

const refusal = resetRefusal(url, APP_DIR, DEV_DB, tempDirs())
if (refusal) {
  console.error(`✗ ${refusal}`)
  process.exit(1)
}

console.log(`Resetting ${sqliteUrlPath(url, APP_DIR)}…`)
const run = spawnSync('npx', ['prisma', 'migrate', 'reset', '--force'], { cwd: APP_DIR, stdio: 'inherit', shell: true })
process.exit(run.status ?? 1)
