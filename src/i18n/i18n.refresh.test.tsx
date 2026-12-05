import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@/test/test-utils'
import { DatePicker } from '@/components/ui/date-picker'
import { MessageTiming } from '@/components/chat/MessageTiming'
import { setLocale } from './index'

const noon = Date.UTC(2026, 11, 5, 12, 0, 0)

describe('language change refresh', () => {
  beforeEach(() => {
    window.localStorage.clear()
    setLocale('en')
  })
  afterEach(() => {
    vi.restoreAllMocks()
    setLocale('en')
  })

  it('re-renders date formats outside the t() hook when the language changes', () => {
    render(<DatePicker value={new Date(noon)} />)
    const button = screen.getByRole('button')
    expect(button.textContent).toBe('12/5/2026')
    act(() => setLocale('fr'))
    expect(button.textContent).toBe('05/12/2026')
    act(() => setLocale('en'))
    expect(button.textContent).toBe('12/5/2026')
  })

  it('re-renders message times (24h in French, 12h in English)', () => {
    render(<MessageTiming durationMs={1000} timestamp={noon / 1000} />)
    const time = () => screen.getByText(/·/).textContent ?? ''
    expect(time()).toMatch(/AM|PM/)
    act(() => setLocale('fr'))
    expect(time()).not.toMatch(/AM|PM/)
  })
})
