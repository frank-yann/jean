import { describe, expect, it } from 'vitest'
import { PROJECT_COLOUR_PALETTE, resolveProjectColour } from './project-colors'

const project = { id: 'p1', name: 'Jean' }

describe('resolveProjectColour', () => {
  it('returns null when nothing is chosen and auto is off', () => {
    expect(
      resolveProjectColour(project, {
        project_colors: {},
        project_colors_auto: false,
      })
    ).toBeNull()
  })

  it('prefers the chosen colour over the automatic one', () => {
    expect(
      resolveProjectColour(project, {
        project_colors: { p1: '#123456' },
        project_colors_auto: true,
      })
    ).toBe('#123456')
  })

  it('gives a stable palette colour from the name when auto is on', () => {
    const prefs = { project_colors: {}, project_colors_auto: true }
    const first = resolveProjectColour(project, prefs)
    expect(PROJECT_COLOUR_PALETTE).toContain(first)
    expect(resolveProjectColour({ id: 'other', name: 'Jean' }, prefs)).toBe(
      first
    )
  })
})
