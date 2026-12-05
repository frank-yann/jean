import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createTaskButtonDeps,
  groupTaskButtons,
  normalizeTaskButtons,
  resolveTaskButtonTarget,
  runTaskButton,
  waitForWorktreeReady,
  taskButtonWorktreeName,
  type TaskButtonDeps,
} from './task-buttons'
import type { TaskButton } from '@/types/preferences'
import type { Worktree } from '@/types/projects'
import type { Session } from '@/types/chat'
import { invoke } from '@/lib/transport'
import { useChatStore } from '@/store/chat-store'

vi.mock('@/lib/transport', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/transport')>()),
  invoke: vi.fn(),
}))

const button: TaskButton = {
  id: 'daily-note',
  label: 'Daily note',
  icon: '📝',
  prompt: 'Write the daily note.',
  backend: 'codex',
  model: 'gpt-5.4',
  effort: 'high',
  execution_mode: 'build',
  create_worktree: true,
}

const selectedWorktree = {
  id: 'wt-selected',
  project_id: 'p-1',
  name: 'selected',
  path: '/w/selected',
  branch: 'selected',
  created_at: 0,
  order: 0,
  session_type: 'worktree',
  status: 'ready',
} satisfies Worktree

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
    prepareSession: vi.fn(async () => {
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
    deps.getSelectedWorktree = vi.fn(() => selectedWorktree)
    const result = await runTaskButton(button, 'p-1', undefined, deps)

    expect(calls).toEqual(['worktree', 'session', 'message', 'open'])
    expect(deps.getSelectedWorktree).not.toHaveBeenCalled()
    expect(result).toEqual({ worktreeId: 'wt-1', sessionId: 's-1' })
    expect(deps.createWorktree).toHaveBeenCalledWith({
      projectId: 'p-1',
      customName: expect.stringMatching(/^daily-note-\d{4}-\d{6}$/),
    })
    expect(deps.prepareSession).toHaveBeenCalledWith({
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
        executionMode: 'build',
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
    expect(deps.openBaseWorktree).toHaveBeenCalledWith('p-1')
    expect(deps.createWorktree).not.toHaveBeenCalled()
    expect(deps.sendPrompt).toHaveBeenCalledWith(
      expect.objectContaining({ model: 'sonnet', backend: 'claude' })
    )
  })

  it('runs the task in the selected ready worktree of the project', async () => {
    const calls: string[] = []
    const deps = makeDeps(calls)
    deps.getSelectedWorktree = () => selectedWorktree
    const result = await runTaskButton(
      { ...button, create_worktree: false },
      'p-1',
      undefined,
      deps
    )

    expect(calls).toEqual(['session', 'message', 'open'])
    expect(result).toEqual({
      worktreeId: selectedWorktree.id,
      sessionId: 's-1',
    })
    expect(deps.prepareSession).toHaveBeenCalledWith(
      expect.objectContaining({
        worktreeId: selectedWorktree.id,
        worktreePath: selectedWorktree.path,
      })
    )
  })

  it.each([
    ['from another project', { project_id: 'p-2' }],
    ['a base session', { session_type: 'base' }],
    ['still pending', { status: 'pending' }],
  ] satisfies [string, Partial<Worktree>][])(
    'uses the base worktree when the selection is %s',
    async (_, overrides) => {
      const calls: string[] = []
      const deps = makeDeps(calls)
      deps.getSelectedWorktree = () => ({ ...selectedWorktree, ...overrides })

      await runTaskButton(
        { ...button, create_worktree: false },
        'p-1',
        undefined,
        deps
      )

      expect(calls).toEqual(['base', 'session', 'message', 'open'])
      expect(deps.openBaseWorktree).toHaveBeenCalledWith('p-1')
    }
  )

  it('does not send anything when the worktree fails', async () => {
    const calls: string[] = []
    const deps = makeDeps(calls)
    deps.createWorktree = vi.fn(async () => {
      throw new Error('boom')
    })
    await expect(runTaskButton(button, 'p-1', undefined, deps)).rejects.toThrow(
      'boom'
    )
    expect(deps.prepareSession).not.toHaveBeenCalled()
    expect(deps.sendPrompt).not.toHaveBeenCalled()
  })
})

describe('task button passive returns', () => {
  const author = {
    id: 'author',
    primary_surface: 'chat',
  } satisfies Partial<Session>
  const initial = { id: 'initial' }

  afterEach(() => {
    useChatStore.setState({ activeSessionIds: {} })
    vi.mocked(invoke).mockReset()
  })

  async function launch(
    returnToParent: boolean | undefined,
    activeSession: Partial<Session> | undefined
  ) {
    useChatStore.setState({
      activeSessionIds: activeSession
        ? { [selectedWorktree.id]: author.id }
        : {},
    })
    vi.mocked(invoke).mockImplementation(async command => {
      switch (command) {
        case 'get_sessions':
          return {
            active_session_id: initial.id,
            sessions: activeSession ? [initial, activeSession] : [initial],
          }
        case 'create_session':
          return { id: 'child' }
        case 'rename_session':
          return undefined
        default:
          throw new Error(`Unexpected command: ${command}`)
      }
    })
    const onNoAuthorSession = vi.fn()
    const sendPrompt = vi.fn(async () => {})
    const result = await runTaskButton(
      {
        ...button,
        create_worktree: false,
        ...(returnToParent === undefined
          ? {}
          : { return_to_parent: returnToParent }),
      },
      'p-1',
      undefined,
      {
        ...createTaskButtonDeps(vi.fn(), undefined, onNoAuthorSession),
        getSelectedWorktree: () => selectedWorktree,
        sendPrompt,
        openSession: vi.fn(),
      }
    )
    expect(sendPrompt).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: result.sessionId })
    )
    return { result, onNoAuthorSession }
  }

  it('creates a fresh child linked to the active chat session in the store', async () => {
    const { result, onNoAuthorSession } = await launch(true, author)
    expect(invoke).toHaveBeenCalledWith('create_session', {
      worktreeId: selectedWorktree.id,
      worktreePath: selectedWorktree.path,
      name: button.label,
      backend: button.backend,
      parentSessionId: author.id,
    })
    expect(invoke).not.toHaveBeenCalledWith('rename_session', expect.anything())
    expect(result.sessionId).toBe('child')
    expect(onNoAuthorSession).not.toHaveBeenCalled()
  })

  it.each([
    ['missing', undefined],
    ['terminal', { ...author, primary_surface: 'terminal' }],
    ['archived', { ...author, archived_at: 123 }],
  ] satisfies [string, Partial<Session> | undefined][])(
    'continues with an informational notice when the author session is %s',
    async (_, activeSession) => {
      const { result, onNoAuthorSession } = await launch(true, activeSession)
      expect(
        vi.mocked(invoke).mock.calls.filter(
          ([command]) => command === 'create_session'
        )
      ).toStrictEqual([
        [
          'create_session',
          {
            worktreeId: selectedWorktree.id,
            worktreePath: selectedWorktree.path,
            name: button.label,
            backend: button.backend,
          },
        ],
      ])
      expect(invoke).not.toHaveBeenCalledWith('rename_session', expect.anything())
      expect(result.sessionId).toBe('child')
      expect(onNoAuthorSession).toHaveBeenCalledOnce()
    }
  )

  it('reuses the initial session without a notice when the field is omitted', async () => {
    const { result, onNoAuthorSession } = await launch(undefined, author)
    expect(invoke).not.toHaveBeenCalledWith('create_session', expect.anything())
    expect(result.sessionId).toBe(initial.id)
    expect(onNoAuthorSession).not.toHaveBeenCalled()
  })
})

describe('task button session reuse (D78)', () => {
  afterEach(() => vi.mocked(invoke).mockReset())

  async function prepare(active: Partial<Session>) {
    vi.mocked(invoke).mockImplementation(async command => {
      if (command === 'get_sessions')
        return { active_session_id: active.id, sessions: [active] }
      if (command === 'create_session') return { id: 'new' }
      if (command === 'rename_session') return undefined
      throw new Error(`Unexpected command: ${command}`)
    })
    const deps = createTaskButtonDeps(vi.fn(), undefined, vi.fn())
    return deps.prepareSession({
      worktreeId: 'w',
      worktreePath: '/w',
      name: 'Bouton',
      backend: 'claude',
    })
  }

  it('reuses an empty chat session', async () => {
    const session = await prepare({ id: 'empty' })
    expect(session.id).toBe('empty')
    expect(invoke).toHaveBeenCalledWith('rename_session', expect.anything())
  })

  it.each<[string, Partial<Session>]>([
    ['a terminal session', { id: 't', primary_surface: 'terminal' }],
    ['a session with a finished run', { id: 'u', last_run_status: 'completed', last_run_started_at: 1 }],
    ['a session with messages', { id: 'm', last_message_at: 1 }],
  ])('creates a new session instead of taking over %s', async (_, active) => {
    const session = await prepare(active)
    expect(session.id).toBe('new')
    expect(invoke).not.toHaveBeenCalledWith('rename_session', expect.anything())
  })
})

describe('taskButtonWorktreeName', () => {
  it('slugifies labels with spaces and accents', () => {
    const now = new Date(2026, 11, 1, 9, 5, 7)
    expect(
      taskButtonWorktreeName(
        { ...button, label: 'Capitalisation Studio é' },
        now
      )
    ).toBe('capitalisation-studio-e-1201-090507')
    expect(
      taskButtonWorktreeName({ ...button, label: '!!', id: 'x_y' }, now)
    ).toBe('x-y-1201-090507')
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

describe('waitForWorktreeReady', () => {
  const wt = (status?: Worktree['status']) =>
    ({ id: 'wt-1', name: 'daily', path: '/w/daily', status }) as Worktree

  it('returns at once when the worktree is already ready', async () => {
    const getWorktree = vi.fn()
    const result = await waitForWorktreeReady(wt('ready'), {
      getWorktree,
      sleep: vi.fn(async () => undefined),
    })
    expect(result.status).toBe('ready')
    expect(getWorktree).not.toHaveBeenCalled()
  })

  it('waits while get_worktree reports not found, then accepts an empty status', async () => {
    let attempts = 0
    const sleep = vi.fn(async () => undefined)
    const result = await waitForWorktreeReady(wt(undefined), {
      getWorktree: vi.fn(async () => {
        attempts += 1
        if (attempts < 3) throw new Error('Worktree not found: wt-1')
        return wt(undefined)
      }),
      sleep,
    })
    expect(attempts).toBe(3)
    expect(sleep).toHaveBeenCalledTimes(2)
    expect(result.path).toBe('/w/daily')
  })

  it('fails when the worktree ends in error', async () => {
    await expect(
      waitForWorktreeReady(wt('pending'), {
        getWorktree: vi.fn(async () => wt('error')),
        sleep: vi.fn(async () => undefined),
      })
    ).rejects.toThrow(/is error/)
  })

  it('gives up after 2 minutes', async () => {
    vi.useFakeTimers()
    try {
      const promise = waitForWorktreeReady(wt(undefined), {
        getWorktree: vi.fn(async () => {
          throw new Error('Worktree not found')
        }),
        sleep: async ms => {
          await vi.advanceTimersByTimeAsync(ms)
        },
      })
      const assertion = expect(promise).rejects.toThrow(/not ready after/)
      await vi.advanceTimersByTimeAsync(130_000)
      await assertion
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('task button groups', () => {
  const mk = (id: string, group?: string): TaskButton => ({
    ...button,
    id,
    label: id,
    group,
  })

  it('trims group in normalization and drops blank groups', () => {
    const [a, b] = normalizeTaskButtons([mk('a', '  Journal '), mk('b', '  ')])
    expect(a?.group).toBe('Journal')
    expect(b && 'group' in b).toBe(false)
  })

  it('orders groups by first button, ungrouped last', () => {
    const groups = groupTaskButtons(
      normalizeTaskButtons([
        mk('a'),
        mk('b', 'Infra'),
        mk('c', 'Journal'),
        mk('d', 'Infra'),
      ])
    )
    expect(groups.map(g => g.group)).toEqual(['Infra', 'Journal', null])
    expect(groups[0]?.buttons.map(b => b.id)).toEqual(['b', 'd'])
    expect(groups[2]?.buttons.map(b => b.id)).toEqual(['a'])
  })

  it('returns no group for no button', () => {
    expect(groupTaskButtons([])).toEqual([])
  })
})

describe('resolveTaskButtonTarget', () => {
  it('uses the project of the targeted worktree', () => {
    expect(
      resolveTaskButtonTarget({
        worktree: { project_id: 'p-wt' },
        selectedProjectId: 'p-sel',
      })
    ).toEqual({ projectId: 'p-wt' })
  })

  it('falls back to the selected project, then to none', () => {
    expect(
      resolveTaskButtonTarget({
        worktree: undefined,
        selectedProjectId: 'p-sel',
      })
    ).toEqual({ projectId: 'p-sel' })
    expect(
      resolveTaskButtonTarget({ worktree: null, selectedProjectId: null })
    ).toEqual({ projectId: null })
  })
})
