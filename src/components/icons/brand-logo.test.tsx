import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  clearClientPreferencesForTests,
  updateClientPreferences,
} from '@/lib/client-preferences'
import { ClaudeIcon } from './ClaudeIcon'
import { GrokIcon } from './GrokIcon'

describe('brand logos', () => {
  afterEach(() => {
    updateClientPreferences({ logo_style: 'mono' })
    clearClientPreferencesForTests()
  })

  it('renders the mono SVG by default and the colour image in brand mode', () => {
    render(<ClaudeIcon data-testid="claude" className="size-4" />)
    const mono = screen.getByTestId('claude')
    expect(mono.tagName.toLowerCase()).toBe('svg')
    expect(mono).toHaveAttribute('data-logo', '')

    act(() => {
      updateClientPreferences({ logo_style: 'brand' })
    })
    const brand = screen.getByTestId('claude')
    expect(brand.tagName.toLowerCase()).toBe('img')
    expect(brand.getAttribute('src')).toMatch(/claude/i)
    expect(brand).toHaveAttribute('alt', 'Claude')
    expect(brand).toHaveAttribute('width', '24')
    expect(brand).toHaveClass('size-4')

    act(() => {
      updateClientPreferences({ logo_style: 'mono' })
    })
    expect(screen.getByTestId('claude').tagName.toLowerCase()).toBe('svg')
  })

  it('keeps the mono SVG in brand mode when no colour variant exists', () => {
    updateClientPreferences({ logo_style: 'brand' })
    render(<GrokIcon data-testid="grok" />)
    expect(screen.getByTestId('grok').tagName.toLowerCase()).toBe('svg')
  })
})
