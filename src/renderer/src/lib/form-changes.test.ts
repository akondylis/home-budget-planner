import { describe, expect, it } from 'vitest'
import { hasChanges } from './form-changes'

describe('hasChanges', () => {
  it('should see typed text, a new choice and an added card', () => {
    expect(hasChanges({ amount: '' }, { amount: '12,50' })).toBe(true)
    expect(hasChanges({ kind: 'BANK' }, { kind: 'VOUCHER_ISSUER' })).toBe(true)
    expect(hasChanges({ cards: [] }, { cards: [{ last4: '1234' }] })).toBe(true)
    expect(hasChanges({ apply: true }, { apply: false })).toBe(true)
  })

  it('should ignore blanks and a value put back as it was', () => {
    expect(hasChanges({ payee: '', categoryId: null }, { payee: '  ', categoryId: undefined })).toBe(false)
    expect(hasChanges({ name: 'Visa' }, { name: 'Visa ' })).toBe(false)
    expect(hasChanges({ a: '1', b: '2' }, { b: '2', a: '1' })).toBe(false)
  })
})
