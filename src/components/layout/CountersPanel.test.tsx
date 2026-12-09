import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@/test/test-utils'
import type * as Transport from '@/lib/transport'
import { CountersPanel } from './CountersPanel'

const mocks = vi.hoisted(() => ({
  claude: vi.fn(),
  codex: vi.fn(),
  grok: vi.fn(),
  invoke: vi.fn(),
}))

vi.mock('@/services/claude-cli', () => ({ useClaudeUsage: mocks.claude }))
vi.mock('@/services/codex-cli', () => ({ useCodexUsage: mocks.codex }))
vi.mock('@/services/grok-cli', () => ({ useGrokUsage: mocks.grok }))
vi.mock('@/lib/transport', async importOriginal => ({
  ...(await importOriginal<typeof Transport>()),
  invokeForOptionalServer: mocks.invoke,
}))

const query = (data: unknown, error: Error | null = null) => ({
  data,
  error,
  isPending: false,
  isFetching: false,
  refetch: vi.fn(),
})

const rowText = (label: string) =>
  screen
    .getAllByRole('row')
    .map(row => row.textContent ?? '')
    .filter(text => text.includes(label))

describe('CountersPanel', () => {
  it('shows used and remaining quota per account, including an exhausted one', async () => {
    mocks.claude.mockReturnValue(
      query({
        planType: 'max',
        session: { usedPercent: 8, resetsAt: null, limitWindowSeconds: 18_000 },
        weekly: null,
      })
    )
    mocks.codex.mockReturnValue(
      query({
        planType: 'plus',
        session: null,
        weekly: null,
        creditsRemaining: 62_096.24,
      })
    )
    mocks.grok.mockReturnValue(
      query(undefined, new Error('Grok is not authenticated'))
    )
    mocks.invoke.mockResolvedValue([
      {
        group: 'Claude and GPT models',
        window: '5h',
        remainingFraction: 0,
        resetTime: '2026-12-09T12:14:56Z',
      },
    ])

    render(<CountersPanel />)

    expect(
      await screen.findByText('Antigravity · Claude and GPT models')
    ).toBeInTheDocument()
    expect(rowText('Claude and GPT')[0]).toMatch(/5 h100\s?%0\s?%/)
    expect(rowText('Claude ·')[0]).toMatch(/5 h8\s?%92\s?%—/)
    expect(rowText('Codex')[0]).toMatch(/62,096\.24/)
    const grok = screen.getByTitle('Grok is not authenticated')
    expect(grok).toHaveTextContent('Unavailable')
    expect(mocks.invoke).toHaveBeenCalledWith(
      undefined,
      'get_antigravity_usage'
    )
  })
})
