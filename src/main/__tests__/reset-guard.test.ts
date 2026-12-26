import { describe, expect, it } from 'vitest'
import { realpathSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'
import { resetRefusal, tempDirs } from '../db/reset-guard'

const APP = resolve('project')
const DEV = join(APP, 'prisma', 'dev.db')
const TEMP = tmpdir()
const refusal = (url: string) => resetRefusal(url, APP, DEV, tempDirs())

describe('resetRefusal', () => {
  it('should allow the dev database and a database in the temp folder', () => {
    expect(refusal(`file:${DEV}`)).toBeNull()
    expect(refusal('file:./prisma/dev.db')).toBeNull()
    expect(refusal(`file:${join(TEMP, 'x', 'test.db')}`)).toBeNull()
  })

  it('should allow the full path when the system gives the short form of the temp folder', () => {
    expect(refusal(`file:${join(realpathSync.native(TEMP), 'test.db')}`)).toBeNull()
    expect(resetRefusal('file:C:/Users/Long Name/Temp/a.db', APP, DEV, ['C:/Users/LONGNA~1/Temp', 'C:/Users/Long Name/Temp'])).toBeNull()
  })

  it('should refuse any other database, a path that climbs out of temp and a non-file URL', () => {
    expect(refusal(`file:${resolve('AppData', 'home-budget-planner', 'home-budget.db')}`)).toMatch(/refusing/)
    expect(refusal(`file:${TEMP}/../home-budget.db`)).toMatch(/refusing/)
    expect(refusal('postgres://host/db')).toMatch(/not a SQLite/)
  })
})
