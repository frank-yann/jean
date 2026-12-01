import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NewTaskBar } from './NewTaskBar'

const mocks = vi.hoisted(() => ({
  preferences: {
    simple_task_mode: true,
    default_backend: 'claude',
  } as Record<string, unknown> | undefined,
  runSimpleTask: vi.fn(async () => ({
    worktreeId: 'wt1',
    sessionId: 's1',
    native: false,
  })),
  createWorktree: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock('@/services/preferences', () => ({
  usePreferences: () => ({ data: mocks.preferences }),
}))
vi.mock('@/services/projects', () => ({
  useCreateWorktree: () => ({ mutateAsync: mocks.createWorktree }),
}))
vi.mock('@/hooks/useInstalledBackends', () => ({
  useInstalledBackends: () => ({ installedBackends: ['claude', 'codex'] }),
}))
vi.mock('@/lib/simple-task', () => ({
  runSimpleTask: mocks.runSimpleTask,
  createSimpleTaskDeps: () => ({ fake: true }),
}))
vi.mock('sonner', () => ({ toast: { error: mocks.toastError } }))

describe('NewTaskBar', () => {
  beforeEach(() => {
    mocks.preferences = { simple_task_mode: true, default_backend: 'claude' }
    mocks.runSimpleTask.mockClear()
    mocks.toastError.mockClear()
  })

  it('renders nothing when simple mode is off', () => {
    mocks.preferences = { simple_task_mode: false }
    render(<NewTaskBar projectId="p1" />)
    expect(screen.queryByTestId('new-task-bar')).toBeNull()
  })

  it('renders the text, the engine (default backend) and a disabled submit', () => {
    render(<NewTaskBar projectId="p1" />)
    expect(screen.getByTestId('new-task-bar')).toBeTruthy()
    expect(screen.getByTestId('new-task-text')).toBeTruthy()
    expect(
      (screen.getByTestId('new-task-engine') as HTMLSelectElement).value
    ).toBe('claude')
    expect(
      (screen.getByTestId('new-task-submit') as HTMLButtonElement).disabled
    ).toBe(true)
  })

  it('submits the text with the chosen engine, then clears the text', async () => {
    render(<NewTaskBar projectId="p1" />)
    fireEvent.change(screen.getByTestId('new-task-engine'), {
      target: { value: 'codex' },
    })
    fireEvent.change(screen.getByTestId('new-task-text'), {
      target: { value: 'Écris note.md contenant OK' },
    })
    fireEvent.click(screen.getByTestId('new-task-submit'))

    await waitFor(() => expect(mocks.runSimpleTask).toHaveBeenCalledTimes(1))
    expect(mocks.runSimpleTask).toHaveBeenCalledWith(
      { text: 'Écris note.md contenant OK', projectId: 'p1', backend: 'codex' },
      mocks.preferences,
      expect.anything()
    )
    await waitFor(() =>
      expect(
        (screen.getByTestId('new-task-text') as HTMLTextAreaElement).value
      ).toBe('')
    )
  })

  it('shows an error toast and keeps the text when the task fails', async () => {
    mocks.runSimpleTask.mockRejectedValueOnce(new Error('boom'))
    render(<NewTaskBar projectId="p1" />)
    fireEvent.change(screen.getByTestId('new-task-text'), {
      target: { value: 'Une tâche' },
    })
    fireEvent.click(screen.getByTestId('new-task-submit'))
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalled())
    expect(
      (screen.getByTestId('new-task-text') as HTMLTextAreaElement).value
    ).toBe('Une tâche')
  })
})
