import { render, screen } from '@/test/test-utils'
import { act } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  StatusIndicator,
  WorkingWaveform,
} from '@/components/ui/status-indicator'
import {
  clearClientPreferencesForTests,
  updateClientPreferences,
} from '@/lib/client-preferences'

afterEach(() => {
  clearClientPreferencesForTests()
})

describe('status indicator tooltips', () => {
  it('uses the shared tooltip trigger instead of a native title', () => {
    render(<StatusIndicator status="waiting" label="Waiting for input" />)
    const dot = screen.getByRole('img', { name: 'Waiting for input' })
    expect(dot).not.toHaveAttribute('title')
    expect(dot).toHaveAttribute('data-slot', 'tooltip-trigger')

    render(<WorkingWaveform label="Working" />)
    const waveform = screen.getByRole('img', { name: 'Working' })
    expect(waveform).not.toHaveAttribute('title')
    expect(waveform).toHaveAttribute('data-slot', 'tooltip-trigger')
  })

  it('leaves unlabeled waveforms without a tooltip', () => {
    const { container } = render(<WorkingWaveform />)
    expect(container.querySelector('[data-slot="tooltip-trigger"]')).toBeNull()
    expect(container.querySelector('[title]')).toBeNull()
  })
})

describe('status indicator styles', () => {
  it('colours dots with the status tokens by default', () => {
    render(<StatusIndicator status="waiting" label="Waiting" />)
    const waitingDot = screen.getByRole('img', {
      name: 'Waiting',
    }).firstElementChild
    expect(waitingDot).toHaveClass('text-status-waiting', 'animate-blink')

    render(<StatusIndicator status="crashed" label="Crashed" />)
    expect(
      screen.getByRole('img', { name: 'Crashed' }).firstElementChild
    ).toHaveClass('text-status-error')

    render(<WorkingWaveform label="Working" />)
    const waveform = screen.getByRole('img', { name: 'Working' })
    expect(waveform).toHaveClass('working-waveform', 'text-status-running')
  })

  it('renders a spinner and an error icon in icons mode', () => {
    act(() => {
      updateClientPreferences({ status_icon_style: 'icons' })
    })

    render(<StatusIndicator status="running" label="Working" />)
    const running = screen.getByRole('img', { name: 'Working' })
    expect(running).toHaveAttribute('data-status-icon', 'running')
    expect(running).not.toHaveClass('working-waveform')
    expect(running.querySelector('svg')).toHaveClass('animate-spin')

    render(<StatusIndicator status="crashed" label="Crashed" />)
    const crashed = screen.getByRole('img', { name: 'Crashed' })
    expect(crashed.querySelector('[data-status-icon="error"]')).toHaveClass(
      'text-status-error'
    )
  })
})
