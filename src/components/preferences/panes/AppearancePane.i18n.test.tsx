import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@/test/test-utils'
import { setLocale } from '@/i18n'
import { AppearancePane } from './AppearancePane'

describe('AppearancePane i18n', () => {
  beforeEach(() => {
    window.localStorage.clear()
    setLocale('fr')
  })
  afterEach(() => setLocale('en'))

  it('renders sections, labels and descriptions in French', () => {
    render(<AppearancePane />)
    for (const text of [
      'Thème',
      'Polices',
      'Mise à l’échelle',
      'Thème de couleurs',
      'Thème personnalisé',
      'Fond du terminal',
      'Police de l’interface',
      'Graisse de la police',
      'Niveau de zoom du bureau',
      'Synchroniser l’échelle du bureau et du mobile',
    ]) {
      expect(screen.getAllByText(text).length, text).toBeGreaterThan(0)
    }
    expect(screen.queryByText('Color theme')).not.toBeInTheDocument()
    expect(screen.queryByText('Fonts')).not.toBeInTheDocument()
    expect(
      screen.getByText(/Vous pouvez changer le niveau de zoom/)
    ).toBeTruthy()
  })

  it('keeps English when the language is English', () => {
    setLocale('en')
    render(<AppearancePane />)
    expect(screen.getByText('Color theme')).toBeInTheDocument()
    expect(screen.getByText('Fonts')).toBeInTheDocument()
  })
})
