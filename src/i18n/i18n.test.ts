import { beforeEach, describe, expect, it, vi } from 'vitest'
import { en } from './en'
import { fr } from './fr'
import {
  getLocale,
  getLocalePreference,
  getLocaleTag,
  setLocale,
  translate,
} from './index'
import { formatLocalTime } from '@/components/chat/time-utils'

describe('i18n', () => {
  beforeEach(() => {
    window.localStorage.clear()
    setLocale('en')
  })

  it('French catalog has exactly the English keys', () => {
    expect(Object.keys(fr).sort()).toEqual(Object.keys(en).sort())
  })

  it('French catalog keeps the same placeholders as English', () => {
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort()
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(vars(fr[key])).toEqual(vars(en[key]))
    }
  })

  it('defaults to English and switches to French', () => {
    expect(getLocale()).toBe('en')
    expect(translate('send.send')).toBe('Send')
    setLocale('fr')
    expect(translate('send.send')).toBe('Envoyer')
  })

  it('interpolates variables', () => {
    setLocale('fr')
    expect(translate('send.cancelTooltip', { shortcut: 'Ctrl+X' })).toBe(
      'Annuler (Ctrl+X)'
    )
  })

  it('translates Steer and Queue', () => {
    setLocale('fr')
    expect(translate('send.steer')).toBe('Rediriger')
    expect(translate('send.queue')).toBe('File d’attente')
  })

  it('formats dates and times with the chosen language', () => {
    const noon = Date.UTC(2026, 11, 1, 12, 0, 0) / 1000
    setLocale('en')
    expect(getLocaleTag()).toBe('en-US')
    const en = formatLocalTime(noon)
    setLocale('fr')
    expect(getLocaleTag()).toBe('fr-FR')
    const fr = formatLocalTime(noon)
    expect(fr).not.toBe(en)
    expect(new Date(noon * 1000).toLocaleDateString(getLocaleTag())).toMatch(
      /^\d{2}\/\d{2}\/2026$/
    )
  })

  it('restores the stored language and sets <html lang> at startup', async () => {
    vi.mocked(window.localStorage.getItem).mockReturnValueOnce('fr')
    document.documentElement.lang = 'xx'
    const fresh = await import('./index?fresh' as string)
    fresh.applyDocumentLanguage()
    expect(fresh.getLocale()).toBe('fr')
    expect(document.documentElement.lang).toBe('fr')
  })

  it('system follows the browser language', () => {
    const spy = vi.spyOn(window.navigator, 'languages', 'get')
    spy.mockReturnValue(['fr-FR', 'en'])
    setLocale('system')
    expect(getLocalePreference()).toBe('system')
    expect(getLocale()).toBe('fr')
    expect(document.documentElement.lang).toBe('fr')
    spy.mockReturnValue(['de-DE', 'en-GB'])
    expect(getLocale()).toBe('en')
    spy.mockRestore()
  })
})
