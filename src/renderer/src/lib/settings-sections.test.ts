import { describe, expect, it } from 'vitest'
import en from '../i18n/en.json'
import { DEFAULT_SETTINGS_SECTION, SETTINGS_GROUPS } from './settings-sections'

const lookup = (key: string) => key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], en)

describe('settings sections', () => {
  const items = SETTINGS_GROUPS.flatMap(g => g.items)

  it('should list each section once and open on one of them', () => {
    expect(new Set(items.map(i => i.id)).size).toBe(items.length)
    expect(items.map(i => i.id)).toContain(DEFAULT_SETTINGS_SECTION)
  })

  it('should have words for every group and section', () => {
    for (const { labelKey } of [...SETTINGS_GROUPS, ...items]) expect(typeof lookup(labelKey), labelKey).toBe('string')
  })
})
