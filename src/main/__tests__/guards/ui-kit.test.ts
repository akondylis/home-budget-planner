import { describe, expect, it } from 'vitest'
import { sources } from './sources'

/** `path:line` of every match of `pattern` */
const hits = (dir: string, pattern: RegExp) =>
  sources(dir).flatMap(f => f.text.split('\n').flatMap((line, i) => (pattern.test(line) ? [`${f.path}:${i + 1}`] : [])))

describe('UI kit rules (.claude/rules/frontend.md)', () => {
  it('should use a native <select> only inside the kit (Field.tsx)', () => {
    const files = new Set(hits('renderer', /<select[\s>]/).map(h => h.replace(/:\d+$/, '')))
    expect([...files]).toEqual(['renderer/src/components/ui/Field.tsx'])
  })

  it('should take colours from tokens, never arbitrary hex classes', () => {
    expect(hits('renderer', /\b[a-z]+-\[#[0-9a-fA-F]{3,8}\]/)).toEqual([])
  })

  it('should format dates with formatDate / formatDateTime', () => {
    expect([...hits('renderer', /\.toLocale(Date|Time)String\(/), ...hits('main', /\.toLocale(Date|Time)String\(/)]).toEqual([])
  })
})
