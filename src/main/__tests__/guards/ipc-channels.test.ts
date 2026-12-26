import { describe, expect, it } from 'vitest'
import { sources } from './sources'

const channels = (dir: string, call: RegExp) => sources(dir).flatMap(f => [...f.text.matchAll(call)].map(m => m[1]))

describe('IPC channels', () => {
  const handled = channels('main', /ipcMain\.handle\(\s*'([^']+)'/g)
  const invoked = channels('preload', /ipcRenderer\.invoke\(\s*'([^']+)'/g)

  it('should have a preload method for every handler, and a handler for every preload method', () => {
    expect(handled.length).toBeGreaterThan(50)
    expect(handled.filter(c => !invoked.includes(c)), 'no preload method').toEqual([])
    expect(invoked.filter(c => !handled.includes(c)), 'no ipcMain.handle').toEqual([])
  })

  it('should register each channel once and name it domain:action', () => {
    expect(handled.filter((c, i) => handled.indexOf(c) !== i)).toEqual([])
    expect(handled.filter(c => !/^[a-z][A-Za-z]*:[a-z][A-Za-z]*$/.test(c))).toEqual([])
  })
})
