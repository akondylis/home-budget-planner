import { afterEach, beforeEach, expect, it, vi } from 'vitest'

beforeEach(() => vi.resetModules())
afterEach(() => vi.unstubAllGlobals())

it('should keep <html lang> on the app language, from the start and after a change', async () => {
  const root = { lang: 'el' }
  vi.stubGlobal('document', { documentElement: root })
  vi.stubGlobal('localStorage', { getItem: () => 'en' })
  const { default: i18next } = await import('./index')
  expect(root.lang).toBe('en')
  await i18next.changeLanguage('el')
  expect(root.lang).toBe('el')
})
