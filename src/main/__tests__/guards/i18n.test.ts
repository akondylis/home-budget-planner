import { describe, expect, it } from 'vitest'
import el from '../../../renderer/src/i18n/el.json'
import en from '../../../renderer/src/i18n/en.json'
import { sources } from './sources'

const flatten = (tree: object, prefix = ''): string[] =>
  Object.entries(tree).flatMap(([k, v]) => (typeof v === 'object' && v !== null ? flatten(v, `${prefix}${k}.`) : [prefix + k]))

const keys = { el: new Set(flatten(el)), en: new Set(flatten(en)) }
/** A key is there as a string, or as a counted pair (`key_one` / `key_other`) */
const has = (lang: 'el' | 'en', key: string) => keys[lang].has(key) || keys[lang].has(`${key}_other`)

/** Codes that never reach the renderer → why */
const INTERNAL_CODES: Record<string, string> = {
  NOT_A_ZIP: 'xlsx.ts: readXlsx turns it into IMPORT_FILE_UNREADABLE',
  NO_SHEET: 'xlsx.ts: readXlsx turns it into IMPORT_FILE_UNREADABLE',
}

describe('translations', () => {
  it('should have the same keys in Greek and English', () => {
    expect([...keys.el].filter(k => !keys.en.has(k)), 'missing in en.json').toEqual([])
    expect([...keys.en].filter(k => !keys.el.has(k)), 'missing in el.json').toEqual([])
  })

  it('should have every key the screens use as a literal', () => {
    const used = sources('renderer').flatMap(f =>
      [...f.text.matchAll(/\bt\(\s*['"]([a-z_]+\.[A-Za-z0-9_.]+)['"]/g)].map(m => ({ path: f.path, key: m[1] })))
    expect(used.length).toBeGreaterThan(500)
    expect(used.filter(u => !has('el', u.key)).map(u => `${u.path} ${u.key}`)).toEqual([])
  })

  it('should have an error.* text for every code the main process and shared code throw', () => {
    const thrown = [...sources('main'), ...sources('shared')].flatMap(f =>
      [...f.text.matchAll(/new Error\(\s*'([A-Z][A-Z0-9_]+)'/g)].map(m => ({ path: f.path, code: m[1] })))
    expect(thrown.length).toBeGreaterThan(50)
    expect(thrown.filter(x => !(x.code in INTERNAL_CODES) && !has('el', `error.${x.code}`)).map(x => `${x.path} ${x.code}`)).toEqual([])
    const codes = new Set(thrown.map(x => x.code))
    expect(Object.keys(INTERNAL_CODES).filter(c => !codes.has(c)), 'remove from INTERNAL_CODES').toEqual([])
  })
})
