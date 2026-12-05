import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@/test/test-utils'
import { setLocale } from '@/i18n'
import { GeneralPane } from './GeneralPane'

vi.mock('@/lib/build-info', () => ({
  CLIENT_BUILD_INFO: { appVersion: 'test' },
  CLIENT_WEB_BUILD_ID: 'test',
}))

describe('GeneralPane i18n', () => {
  beforeEach(() => {
    window.localStorage.clear()
    setLocale('fr')
  })
  afterEach(() => setLocale('en'))

  it('renders the Defaults and Advanced sections in French', () => {
    render(<GeneralPane />)
    expect(screen.getByText('Valeurs par défaut')).toBeInTheDocument()
    expect(screen.getByText('Backend par défaut')).toBeInTheDocument()
    expect(screen.getByText('Permissions par défaut')).toBeInTheDocument()
    expect(screen.getByText('Avancé')).toBeInTheDocument()
    expect(screen.getByText('Mode débogage')).toBeInTheDocument()
    expect(screen.queryByText('Default backend')).not.toBeInTheDocument()
    expect(screen.queryByText('Debug mode')).not.toBeInTheDocument()
  })

  it('renders the same sections in English', () => {
    setLocale('en')
    render(<GeneralPane />)
    expect(screen.getByText('Defaults')).toBeInTheDocument()
    expect(screen.getByText('Default backend')).toBeInTheDocument()
  })
})
