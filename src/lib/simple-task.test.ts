import { describe, expect, it, vi } from 'vitest'
import {
  runSimpleTask,
  simpleTaskDisplayName,
  simpleTaskSessionName,
  simpleTaskWorktreeName,
  type SimpleTaskDeps,
} from './simple-task'
import type { Session } from '@/types/chat'
import type { Worktree } from '@/types/projects'

const worktree = (status: Worktree['status']): Worktree =>
  ({ id: 'wt1', path: '/p/wt1', name: 'n', status }) as Worktree
const session = { id: 's1', name: 'x' } as Session

function makeDeps(overrides: Partial<SimpleTaskDeps> = {}) {
  const calls: string[] = []
  const deps: SimpleTaskDeps = {
    createWorktree: vi.fn(async () => {
      calls.push('createWorktree')
      return worktree('pending')
    }),
    getWorktree: vi.fn(async () => {
      calls.push('getWorktree')
      return worktree('ready')
    }),
    openNativeSession: vi.fn(async () => {
      calls.push('openNativeSession')
      return { id: 'native1' } as Session
    }),
    getInitialSessionId: vi.fn(async () => {
      calls.push('getInitialSessionId')
      return 'initial1'
    }),
    closeSession: vi.fn(async () => {
      calls.push('closeSession')
    }),
    prepareSession: vi.fn(async () => {
      calls.push('prepareSession')
      return session
    }),
    sendPrompt: vi.fn(async () => {
      calls.push('sendPrompt')
    }),
    openSession: vi.fn(() => {
      calls.push('openSession')
    }),
    sleep: vi.fn(async () => undefined),
    ...overrides,
  }
  return { deps, calls }
}

const input = {
  text: 'Écris note.md contenant OK',
  projectId: 'p1',
  backend: 'claude' as const,
}

describe('simpleTaskWorktreeName', () => {
  it('derives a git-safe ascii name from the text, with a timestamp', () => {
    const name = simpleTaskWorktreeName(
      'Écris note.md contenant OK !',
      new Date(2026, 11, 1, 9, 5, 7)
    )
    expect(name).toBe('ecris-note-md-contenant-ok-1201-090507')
  })

  it('caps the slug length and falls back for non-latin text', () => {
    const now = new Date(2026, 0, 2, 3, 4, 5)
    expect(
      simpleTaskWorktreeName('a'.repeat(100), now).length
    ).toBeLessThanOrEqual(32 + '-0102-030405'.length)
    expect(simpleTaskWorktreeName('日本語', now)).toBe('tache-0102-030405')
  })
})

describe('simpleTaskSessionName', () => {
  it('uses the first line and shortens long text', () => {
    expect(simpleTaskSessionName('Titre\nsuite')).toBe('Titre')
    expect(simpleTaskSessionName('x'.repeat(200)).length).toBe(60)
  })
})

describe('runSimpleTask', () => {
  it('chat: worktree (waited ready) -> session -> prompt -> open', async () => {
    const { deps, calls } = makeDeps()
    const result = await runSimpleTask(
      input,
      { default_new_session_kind: 'chat', default_execution_mode: 'yolo' },
      deps
    )
    expect(calls).toEqual([
      'createWorktree',
      'getWorktree',
      'prepareSession',
      'sendPrompt',
      'openSession',
    ])
    expect(result).toEqual({
      worktreeId: 'wt1',
      sessionId: 's1',
      native: false,
    })
    expect(deps.sendPrompt).toHaveBeenCalledWith(
      expect.objectContaining({
        worktreePath: '/p/wt1',
        message: 'Écris note.md contenant OK',
        backend: 'claude',
        executionMode: 'yolo',
      })
    )
  })

  it('native: the worktree exists before the CLI starts in it', async () => {
    const { deps, calls } = makeDeps()
    const result = await runSimpleTask(
      input,
      { default_new_session_kind: 'claude' },
      deps
    )
    expect(calls).toEqual([
      'createWorktree',
      'getWorktree',
      'getInitialSessionId',
      'openNativeSession',
      'closeSession',
      'openSession',
    ])
    expect(deps.closeSession).toHaveBeenCalledWith({
      worktreeId: 'wt1',
      worktreePath: '/p/wt1',
      sessionId: 'initial1',
    })
    expect(deps.openNativeSession).toHaveBeenCalledWith(
      expect.objectContaining({
        newSessionKind: 'claude',
        worktreePath: '/p/wt1',
        prompt: 'Écris note.md contenant OK',
      })
    )
    expect(result.native).toBe(true)
    expect(deps.prepareSession).not.toHaveBeenCalled()
  })

  it('native: keeps going when the empty initial session cannot be closed', async () => {
    const { deps } = makeDeps({
      closeSession: vi.fn(async () => {
        throw new Error('boom')
      }),
    })
    const result = await runSimpleTask(
      input,
      { default_new_session_kind: 'claude' },
      deps
    )
    expect(result.native).toBe(true)
    expect(deps.openSession).toHaveBeenCalled()
  })

  it('native: no closing when the initial session is the native one or absent', async () => {
    const { deps } = makeDeps({
      getInitialSessionId: vi.fn(async () => null),
    })
    await runSimpleTask(input, { default_new_session_kind: 'claude' }, deps)
    expect(deps.closeSession).not.toHaveBeenCalled()
  })

  it('chat: reuses the initial session and never closes it', async () => {
    const { deps } = makeDeps()
    await runSimpleTask(input, undefined, deps)
    expect(deps.closeSession).not.toHaveBeenCalled()
  })

  it('native CLI unavailable: falls back to Jean Chat in the same worktree', async () => {
    const { deps, calls } = makeDeps({
      openNativeSession: vi.fn(async () => null),
    })
    const result = await runSimpleTask(
      input,
      { default_new_session_kind: 'claude' },
      deps
    )
    expect(calls).toContain('prepareSession')
    expect(result.native).toBe(false)
    expect(deps.createWorktree).toHaveBeenCalledTimes(1)
  })

  it('refuses an empty text before touching Git', async () => {
    const { deps } = makeDeps()
    await expect(
      runSimpleTask({ ...input, text: '  ' }, undefined, deps)
    ).rejects.toThrow()
    expect(deps.createWorktree).not.toHaveBeenCalled()
  })

  it('waits until the worktree is registered (not found at first)', async () => {
    let attempts = 0
    let attemptsWhenCliStarted = 0
    const { deps, calls } = makeDeps({
      openNativeSession: vi.fn(async () => {
        attemptsWhenCliStarted = attempts
        return { id: 'native1' } as Session
      }),
      // create_worktree returns without a status; the folder does not exist yet.
      createWorktree: vi.fn(async () => worktree(undefined)),
      getWorktree: vi.fn(async () => {
        attempts += 1
        if (attempts < 3) throw new Error('Worktree not found: wt1')
        return worktree(undefined)
      }),
    })
    await runSimpleTask(input, { default_new_session_kind: 'claude' }, deps)
    expect(attempts).toBe(3)
    expect(deps.sleep).toHaveBeenCalledTimes(2)
    expect(calls).toEqual([
      'getInitialSessionId',
      'closeSession',
      'openSession',
    ])
    expect(attemptsWhenCliStarted).toBe(3)
  })

  it('stops with a readable error when the worktree fails', async () => {
    const { deps } = makeDeps({
      getWorktree: vi.fn(async () => worktree('error')),
    })
    await expect(runSimpleTask(input, undefined, deps)).rejects.toThrow(
      /espace de travail/
    )
    expect(deps.prepareSession).not.toHaveBeenCalled()
  })
})

describe('simpleTaskDisplayName', () => {
  const wt = { name: 'ecris-note-md-contenant-ok-1201-090507' }
  const sessions = [
    { name: 'Autre', order: 1 },
    { name: 'Écris note.md contenant OK', order: 0 },
  ]

  it('shows the readable task name in simple mode', () => {
    expect(simpleTaskDisplayName(wt, sessions, true)).toBe(
      'Écris note.md contenant OK'
    )
  })

  it('keeps the worktree name outside simple mode, for a base session or without sessions', () => {
    expect(simpleTaskDisplayName(wt, sessions, false)).toBe(wt.name)
    expect(simpleTaskDisplayName(wt, sessions, true, true)).toBe(wt.name)
    expect(simpleTaskDisplayName(wt, [], true)).toBe(wt.name)
    expect(simpleTaskDisplayName(wt, undefined, true)).toBe(wt.name)
  })
})
