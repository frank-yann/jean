import { describe, expect, it, vi } from 'vitest'
import {
  normalizeTaskButtons,
  runTaskButton,
  type TaskButtonDeps,
} from './task-buttons'
import type { TaskButton } from '@/types/preferences'
import type { Worktree } from '@/types/projects'
import type { Session } from '@/types/chat'

const button: TaskButton = {
  id: 'daily-note',
  label: 'Daily note',
  icon: '📝',
  prompt: 'Write the daily note.',
  backend: 'codex',
  model: 'gpt-5.4',
  effort: 'high',
  create_worktree: true,
}

function makeDeps(calls: string[], pendingPolls = 0): TaskButtonDeps {
  let polls = 0
  const worktree = (status: Worktree['status']) =>
    ({ id: 'wt-1', name: 'daily', path: '/w/daily', status }) as Worktree
  return {
    createWorktree: vi.fn(async () => {
      calls.push('worktree')
      return worktree(pendingPolls > 0 ? 'pending' : 'ready')
    }),
    openBaseWorktree: vi.fn(async () => {
      calls.push('base')
      return worktree('ready')
    }),
    getWorktree: vi.fn(async () => {
      calls.push('poll')
      polls++
      return worktree(polls >= pendingPolls ? 'ready' : 'pending')
    }),
    createSession: vi.fn(async () => {
      calls.push('session')
      return { id: 's-1' } as Session
    }),
    sendPrompt: vi.fn(async () => {
      calls.push('message')
    }),
    openSession: vi.fn(() => {
      calls.push('open')
    }),
    sleep: vi.fn(() => Promise.resolve()),
  }
}

describe('runTaskButton', () => {
  it('creates worktree, then session, then sends the prompt, then opens', async () => {
    const calls: string[] = []
    const deps = makeDeps(calls)
    const result = await runTaskButton(button, 'p-1', undefined, deps)

    expect(calls).toEqual(['worktree', 'session', 'message', 'open'])
    expect(result).toEqual({ worktreeId: 'wt-1', sessionId: 's-1' })
    expect(deps.createWorktree).toHaveBeenCalledWith({
      projectId: 'p-1',
      customName: 'Daily note',
    })
    expect(deps.createSession).toHaveBeenCalledWith({
      worktreeId: 'wt-1',
      worktreePath: '/w/daily',
      name: 'Daily note',
      backend: 'codex',
    })
    expect(deps.sendPrompt).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: 's-1',
        message: 'Write the daily note.',
        model: 'gpt-5.4',
        backend: 'codex',
        effortLevel: 'high',
      })
    )
  })

  it('waits until the worktree is ready before creating the session', async () => {
    const calls: string[] = []
    await runTaskButton(button, 'p-1', undefined, makeDeps(calls, 2))
    expect(calls).toEqual([
      'worktree',
      'poll',
      'poll',
      'session',
      'message',
      'open',
    ])
  })

  it('uses the base session and the default model without a worktree', async () => {
    const calls: string[] = []
    const deps = makeDeps(calls)
    await runTaskButton(
      { id: 'todo', label: 'To-do', prompt: 'Go', create_worktree: false },
      'p-1',
      { selected_model: 'sonnet' },
      deps
    )
    expect(calls).toEqual(['base', 'session', 'message', 'open'])
    expect(deps.createWorktree).not.toHaveBeenCalled()
    expect(deps.sendPrompt).toHaveBeenCalledWith(
      expect.objectContaining({ model: 'sonnet', backend: 'claude' })
    )
  })

  it('does not send anything when the worktree fails', async () => {
    const calls: string[] = []
    const deps = makeDeps(calls)
    deps.createWorktree = vi.fn(async () => {
      throw new Error('boom')
    })
    await expect(runTaskButton(button, 'p-1', undefined, deps)).rejects.toThrow(
      'boom'
    )
    expect(deps.createSession).not.toHaveBeenCalled()
    expect(deps.sendPrompt).not.toHaveBeenCalled()
  })
})

describe('normalizeTaskButtons', () => {
  it('drops entries missing id, label or prompt', () => {
    expect(
      normalizeTaskButtons([
        button,
        { ...button, id: '' },
        { ...button, prompt: ' ' },
        { ...button, label: '' },
      ])
    ).toEqual([button])
    expect(normalizeTaskButtons(undefined)).toEqual([])
  })
})
