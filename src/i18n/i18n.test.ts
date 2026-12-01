import { beforeEach, describe, expect, it } from 'vitest'
import { en } from './en'
import { fr } from './fr'
import { getLocale, setLocale, translate } from './index'

describe('i18n', () => {
  beforeEach(() => setLocale('en'))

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
})
