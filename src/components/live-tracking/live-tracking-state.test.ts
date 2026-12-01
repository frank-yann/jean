import { describe, expect, it } from 'vitest'
import type { AllSessionsEntry, Session, ToolCall } from '@/types/chat'
import type { SessionStatus } from '@/components/chat/session-card-utils'
import {
  buildLiveRows,
  countByBadge,
  extractLivePlan,
  formatAge,
  getAttentionQueue,
  getLiveBackendName,
  getLiveBadge,
  getSessionLiveBadge,
  hasSessionFailure,
  LIVE_TRACKING_REFETCH_MS,
  groupRowsByProject,
  sortLiveRows,
  summarizeWorktreeGit,
} from './live-tracking-state'

function makeSession(id: string, extra: Partial<Session> = {}): Session {
  return {
    id,
    name: id,
    order: 0,
    created_at: 1_700_000_000,
    updated_at: 1_700_000_000,
    messages: [],
    ...extra,
  }
}

function entry(
  projectId: string,
  sessions: Session[],
  worktreeId = `${projectId}-wt`
): AllSessionsEntry {
  return {
    project_id: projectId,
    project_name: projectId.toUpperCase(),
    worktree_id: worktreeId,
    worktree_name: worktreeId,
    worktree_path: `/tmp/${worktreeId}`,
    sessions,
  }
}

describe('getLiveBadge', () => {
  const cases: [SessionStatus, ReturnType<typeof getLiveBadge>][] = [
    ['planning', 'working'],
    ['vibing', 'working'],
    ['yoloing', 'working'],
    ['reviewing', 'working'],
    ['scheduled', 'working'],
    ['waiting', 'waiting'],
    ['plan_approval', 'waiting'],
    ['input_required', 'waiting'],
    ['permission', 'waiting'],
    ['command_approval', 'waiting'],
    ['mcp_input', 'waiting'],
    ['tool_approval', 'waiting'],
    ['crashed', 'failed'],
    ['completed', 'done'],
    ['review', 'done'],
    ['cancelled', 'done'],
    ['idle', 'done'],
  ]
  it.each(cases)('maps %s to %s', (status, badge) => {
    expect(getLiveBadge(status)).toBe(badge)
  })
})

describe('getLiveBackendName', () => {
  it('names the engines users know', () => {
    expect(getLiveBackendName('claude')).toBe('Claude')
    expect(getLiveBackendName('codex')).toBe('Codex')
    expect(getLiveBackendName('opencode')).toBe('OpenCode')
    expect(getLiveBackendName('antigravity')).toBe('agy')
    expect(getLiveBackendName('pi')).toBe('Pi')
  })
  it('defaults to Claude when the session has no backend', () => {
    expect(getLiveBackendName(undefined)).toBe('Claude')
  })
})

describe('extractLivePlan', () => {
  const todoCall = (
    id: string,
    todos: { content: string; status: string }[]
  ): ToolCall => ({
    id,
    name: 'TodoWrite',
    input: {
      todos: todos.map(t => ({ ...t, activeForm: t.content })),
    },
  })

  it('reads the checklist from live tool calls first', () => {
    const plan = extractLivePlan(makeSession('a'), [
      todoCall('t1', [
        { content: 'Write tests', status: 'completed' },
        { content: 'Ship', status: 'in_progress' },
      ]),
    ])
    expect(plan).toEqual([
      { text: 'Write tests', status: 'completed' },
      { text: 'Ship', status: 'in_progress' },
    ])
  })

  it('falls back to the newest assistant message with a checklist', () => {
    const session = makeSession('a', {
      messages: [
        {
          id: 'm1',
          session_id: 'a',
          role: 'assistant',
          content: '',
          timestamp: 1,
          tool_calls: [todoCall('t1', [{ content: 'Old', status: 'pending' }])],
        },
        {
          id: 'm2',
          session_id: 'a',
          role: 'assistant',
          content: '',
          timestamp: 2,
          tool_calls: [todoCall('t2', [{ content: 'New', status: 'pending' }])],
        },
      ],
    })
    expect(extractLivePlan(session, undefined)).toEqual([
      { text: 'New', status: 'pending' },
    ])
  })

  it('reads Codex plan steps', () => {
    const plan = extractLivePlan(makeSession('a'), [
      {
        id: 'p1',
        name: 'CodexPlan',
        input: {
          source: 'codex',
          steps: [
            { step: 'Read code', status: 'completed' },
            { step: 'Patch', status: 'pending' },
          ],
        },
      },
    ])
    expect(plan.map(p => p.status)).toEqual(['completed', 'pending'])
  })

  it('returns an empty list when the agent published no plan', () => {
    expect(extractLivePlan(makeSession('a'), [])).toEqual([])
  })
})

describe('rows, queue and grouping', () => {
  const statuses: Record<string, SessionStatus> = {
    run: 'vibing',
    ask: 'input_required',
    askOld: 'plan_approval',
    bad: 'crashed',
    ok: 'completed',
    gone: 'vibing',
  }
  const entries = [
    entry('p1', [
      makeSession('run', { updated_at: 1_700_000_300 }),
      makeSession('ask', { updated_at: 1_700_000_200 }),
      makeSession('gone', { archived_at: 1_700_000_100 }),
    ]),
    entry('p2', [
      makeSession('askOld', { updated_at: 1_700_000_100 }),
      makeSession('bad', { updated_at: 1_700_000_400, backend: 'codex' }),
      makeSession('ok', { updated_at: 1_700_000_500 }),
    ]),
  ]
  const rows = buildLiveRows(entries, s => statuses[s.id] ?? 'idle')

  it('skips archived sessions and derives the badge', () => {
    expect(rows.map(r => r.session.id).sort()).toEqual(
      ['ask', 'askOld', 'bad', 'ok', 'run'].sort()
    )
    expect(rows.find(r => r.session.id === 'bad')?.badge).toBe('failed')
  })

  it('queues waiting sessions oldest first', () => {
    expect(getAttentionQueue(rows).map(r => r.session.id)).toEqual([
      'askOld',
      'ask',
    ])
  })

  it('sorts waiting, failed, working, done', () => {
    expect(sortLiveRows(rows).map(r => r.badge)).toEqual([
      'waiting',
      'waiting',
      'failed',
      'working',
      'done',
    ])
  })

  it('counts by badge', () => {
    expect(countByBadge(rows)).toEqual({
      working: 1,
      waiting: 2,
      done: 1,
      failed: 1,
    })
  })

  it('groups per project keeping the urgent rows first', () => {
    const groups = groupRowsByProject(rows)
    expect(groups.map(g => g.projectId)).toEqual(['p1', 'p2'])
    expect(groups[1]?.rows.map(r => r.session.id)).toEqual([
      'askOld',
      'bad',
      'ok',
    ])
  })

  it('keeps same project id on two servers apart', () => {
    const two = buildLiveRows(
      [
        { ...entry('p1', [makeSession('a')]), serverId: 's1' },
        { ...entry('p1', [makeSession('b')]), serverId: 's2' },
      ],
      () => 'idle'
    )
    expect(groupRowsByProject(two)).toHaveLength(2)
  })
})

describe('summarizeWorktreeGit', () => {
  it('returns null without cached data', () => {
    expect(summarizeWorktreeGit({})).toBeNull()
  })
  it('summarizes cached counts', () => {
    expect(
      summarizeWorktreeGit({
        cached_ahead_count: 2,
        cached_uncommitted_added: 10,
        cached_uncommitted_removed: 3,
      })
    ).toEqual({ ahead: 2, unpushed: 0, added: 10, removed: 3 })
  })
})

describe('formatAge', () => {
  const now = 1_700_000_000_000
  it('formats minutes, hours, days', () => {
    expect(formatAge(now - 10_000, now)).toBe('now')
    expect(formatAge(now - 5 * 60_000, now)).toBe('5m')
    expect(formatAge(now - 3 * 3_600_000, now)).toBe('3h')
    expect(formatAge(now - 2 * 86_400_000, now)).toBe('2d')
    expect(formatAge(0, now)).toBe('')
  })
})

describe('failure detection', () => {
  const plain = makeSession('plain')
  const failedDelegation = makeSession('deleg', {
    delegated_by: {
      origin_session_id: 'o',
      origin_worktree_id: 'w',
      outcome: { status: 'failed', body: 'boom', ended_at: 1 },
    },
  })
  const okDelegation = makeSession('ok', {
    delegated_by: {
      origin_session_id: 'o',
      origin_worktree_id: 'w',
      outcome: { status: 'done', body: '', ended_at: 1 },
    },
  })

  it('detects a stream error and a failed delegation', () => {
    expect(hasSessionFailure(plain, 'API error')).toBe(true)
    expect(hasSessionFailure(failedDelegation)).toBe(true)
    expect(hasSessionFailure(okDelegation)).toBe(false)
    expect(hasSessionFailure(plain, null)).toBe(false)
  })

  it('turns a finished session with an error into failed', () => {
    expect(getSessionLiveBadge('idle', plain, 'API error')).toBe('failed')
    expect(getSessionLiveBadge('completed', failedDelegation)).toBe('failed')
    expect(getSessionLiveBadge('crashed', plain)).toBe('failed')
  })

  it('keeps working and waiting over an old error', () => {
    expect(getSessionLiveBadge('vibing', plain, 'old')).toBe('working')
    expect(getSessionLiveBadge('permission', plain, 'old')).toBe('waiting')
  })

  it('stays done without any failure signal', () => {
    expect(getSessionLiveBadge('completed', okDelegation)).toBe('done')
  })

  it('feeds buildLiveRows with the per-session error', () => {
    const rows = buildLiveRows(
      [entry('p', [makeSession('a'), makeSession('b')])],
      () => 'completed',
      () => [],
      s => (s.id === 'b' ? 'boom' : null)
    )
    expect(rows.map(r => r.badge)).toEqual(['done', 'failed'])
  })

  it('refreshes every 5 seconds', () => {
    expect(LIVE_TRACKING_REFETCH_MS).toBe(5000)
  })
})
