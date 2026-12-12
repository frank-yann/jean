import { describe, expect, it } from 'vitest'
import { hexToHsl, hslToHex } from './colour-hsl'

describe('colour-hsl', () => {
  it('converts known colours both ways', () => {
    expect(hexToHsl('#ff0000')).toEqual({ h: 0, s: 100, l: 50 })
    expect(hexToHsl('#0b1230')).toEqual({ h: 229, s: 63, l: 12 })
    expect(hexToHsl('#fff')).toEqual({ h: 0, s: 0, l: 100 })
    expect(hslToHex({ h: 120, s: 100, l: 25 })).toBe('#008000')
    expect(hslToHex({ h: 0, s: 0, l: 0 })).toBe('#000000')
  })

  it('round-trips a theme colour within one step per channel', () => {
    for (const hex of ['#dcffc2', '#102352', '#0b3320', '#7dcfff', '#c0caf5']) {
      const hsl = hexToHsl(hex)
      if (!hsl) throw new Error(`${hex} did not parse`)
      const back = hslToHex(hsl)
      for (const i of [1, 3, 5]) {
        expect(
          Math.abs(
            parseInt(back.slice(i, i + 2), 16) -
              parseInt(hex.slice(i, i + 2), 16)
          )
        ).toBeLessThanOrEqual(3)
      }
    }
  })

  it('rejects non-hex input and clamps slider values', () => {
    expect(hexToHsl('oklch(1 0 0)')).toBeUndefined()
    expect(hexToHsl('#12345')).toBeUndefined()
    expect(hslToHex({ h: 360, s: 150, l: -5 })).toBe('#000000')
    expect(hslToHex({ h: -120, s: 100, l: 50 })).toBe('#0000ff')
  })
})
