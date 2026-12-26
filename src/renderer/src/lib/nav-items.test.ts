import { describe, expect, it } from 'vitest'
import en from '../i18n/en.json'
import el from '../i18n/el.json'
import { MAIN_NAV_ITEMS, NAV_GROUPS } from './nav-items'
import { TOUR_STEPS } from './app-tour'

describe('NAV_GROUPS', () => {
  it('should hold each place once, under a heading named in both languages', () => {
    const ids = MAIN_NAV_ITEMS.map(i => i.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const { labelKey } of NAV_GROUPS.slice(1)) {
      const key = labelKey!.split('.')[1] as keyof typeof en.nav
      expect(en.nav[key]).toBeTruthy()
      expect(el.nav[key]).toBeTruthy()
    }
  })

  it('should be walked by the tour in the same order', () => {
    const order = MAIN_NAV_ITEMS.map(i => i.id as string)
    const visited = TOUR_STEPS.flatMap(s => [...s.anchors] as string[]).filter(a => order.includes(a))
    expect(visited).toEqual(order)
  })
})
