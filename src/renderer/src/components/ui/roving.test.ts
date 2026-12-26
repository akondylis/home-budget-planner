import { describe, expect, it } from 'vitest'
import { rovingIndex, tabStopIndex } from './roving'

const items = [{}, { disabled: true }, {}, {}]

describe('rovingIndex', () => {
  it('should move with the arrows, skipping disabled items and wrapping at the ends', () => {
    expect(rovingIndex('ArrowRight', 0, items)).toBe(2)
    expect(rovingIndex('ArrowDown', 3, items)).toBe(0)
    expect(rovingIndex('ArrowLeft', 2, items)).toBe(0)
    expect(rovingIndex('ArrowUp', 0, items)).toBe(3)
  })

  it('should jump to the first and last enabled items with Home and End', () => {
    const edges = [{ disabled: true }, {}, {}, { disabled: true }]
    expect(rovingIndex('Home', 2, edges)).toBe(1)
    expect(rovingIndex('End', 1, edges)).toBe(2)
  })

  it('should let other keys through and return -1 when nothing is enabled', () => {
    expect(rovingIndex('Enter', 0, items)).toBeNull()
    expect(rovingIndex('Tab', 0, items)).toBeNull()
    expect(rovingIndex('ArrowRight', 0, [{ disabled: true }])).toBe(-1)
  })
})

describe('tabStopIndex', () => {
  it('should be the current item when enabled, else the first enabled one', () => {
    expect(tabStopIndex(items, 2)).toBe(2)
    expect(tabStopIndex(items, 1)).toBe(0)
    expect(tabStopIndex(items, -1)).toBe(0)
    expect(tabStopIndex([{ disabled: true }], 0)).toBe(-1)
  })
})
