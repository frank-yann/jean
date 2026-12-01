import {
  foldTodoWriteToolCalls,
  isPlanToolCall,
  type AllSessionsEntry,
  type Backend,
  type PlanToolInput,
  type Session,
  type ToolCall,
} from '@/types/chat'
import type { Worktree } from '@/types/projects'
import {
  isActionableWaitingStatus,
  type SessionStatus,
} from '@/components/chat/session-card-utils'

/** Session list refresh period while the Live tracking view is open. */
export const LIVE_TRACKING_REFETCH_MS = 5_000

/** The four states shown on a live-tracking dot. */
export type LiveBadge = 'working' | 'waiting' | 'done' | 'failed'

export const LIVE_BADGE_META: Record<
  LiveBadge,
  { emoji: string; label: string }
> = {
  working: { emoji: '🔵', label: 'Working' },
  waiting: { emoji: '🟠', label: 'Waiting for your reply' },
  done: { emoji: '🟢', label: 'Done' },
  failed: { emoji: '🔴', label: 'Failed' },
}

/** Order used to sort rows: what needs the user first, finished last. */
const LIVE_BADGE_RANK: Record<LiveBadge, number> = {
  waiting: 0,
  failed: 1,
  working: 2,
  done: 3,
}

/**
 * Collapse the lossless session status into the four live-tracking states.
 * Anything that blocks on the user is `waiting`; a crash is `failed`; live
 * runs (including reviews and scheduled wakeups) are `working`; everything
 * else, including idle and cancelled sessions, is `done`.
 */
export function getLiveBadge(status: SessionStatus): LiveBadge {
  if (isActionableWaitingStatus(status)) return 'waiting'
  switch (status) {
    case 'crashed':
      return 'failed'
    case 'planning':
    case 'vibing':
    case 'yoloing':
    case 'reviewing':
    case 'scheduled':
      return 'working'
    default:
      return 'done'
  }
}

/**
 * Failure signals the client already knows besides the `crashed` run status:
 * an inline stream error held in the chat store (cleared on the next send)
 * and a delegated run whose recorded outcome is `failed`.
 */
export function hasSessionFailure(
  session: Pick<Session, 'delegated_by'>,
  sessionError?: string | null
): boolean {
  if (sessionError) return true
  return session.delegated_by?.outcome?.status === 'failed'
}

/**
 * Badge for a session: the status badge, except that a finished session
 * (`done`) carrying a failure signal is `failed`. Working and waiting win,
 * since a retry or a question is more current than an old error.
 */
export function getSessionLiveBadge(
  status: SessionStatus,
  session: Pick<Session, 'delegated_by'>,
  sessionError?: string | null
): LiveBadge {
  const badge = getLiveBadge(status)
  if (badge === 'done' && hasSessionFailure(session, sessionError)) {
    return 'failed'
  }
  return badge
}

/** Engine name shown next to the logo (matches the names users know). */
export function getLiveBackendName(backend: Backend | undefined): string {
  switch (backend ?? 'claude') {
    case 'claude':
      return 'Claude'
    case 'codex':
      return 'Codex'
    case 'opencode':
      return 'OpenCode'
    case 'antigravity':
      return 'agy'
    case 'pi':
      return 'Pi'
    case 'cursor':
      return 'Cursor'
    case 'commandcode':
      return 'Command Code'
    case 'grok':
      return 'Grok'
    case 'kimi':
      return 'Kimi'
    case 'devin':
      return 'Devin'
    case 'muse':
      return 'Muse'
  }
}

export interface LivePlanItem {
  text: string
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled'
}

function planItemsFromToolCalls(toolCalls: ToolCall[]): LivePlanItem[] {
  const todos = foldTodoWriteToolCalls(toolCalls)
  if (todos.length > 0) {
    return todos.map(todo => ({ text: todo.content, status: todo.status }))
  }
  // Codex `CodexPlan` steps travel on the plan tool input.
  for (let i = toolCalls.length - 1; i >= 0; i--) {
    const call = toolCalls[i]
    if (!call || !isPlanToolCall(call)) continue
    const steps = (call.input as PlanToolInput | null)?.steps
    if (steps && steps.length > 0) {
      return steps
        .filter(step => typeof step.step === 'string' && step.step.length > 0)
        .map(step => ({ text: step.step, status: step.status }))
    }
  }
  return []
}

/**
 * The agent's checklist, when the stream carries one. Live tool calls win
 * over the persisted transcript; otherwise the newest assistant message that
 * holds a checklist is used. Empty when the agent never published a plan.
 */
export function extractLivePlan(
  session: Pick<Session, 'messages'>,
  activeToolCalls: ToolCall[] | undefined
): LivePlanItem[] {
  if (activeToolCalls && activeToolCalls.length > 0) {
    const live = planItemsFromToolCalls(activeToolCalls)
    if (live.length > 0) return live
  }
  const messages = session.messages ?? []
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]
    if (message?.role !== 'assistant' || !message.tool_calls?.length) continue
    const items = planItemsFromToolCalls(message.tool_calls)
    if (items.length > 0) return items
  }
  return []
}

export interface LiveSessionRow {
  key: string
  session: Session
  badge: LiveBadge
  status: SessionStatus
  projectId: string
  projectName: string
  worktreeId: string
  worktreeName: string
  worktreePath: string
  serverId?: string
  /** Unix milliseconds of the newest known activity. */
  activityAt: number
  plan: LivePlanItem[]
}

/** Timestamps arrive in seconds or milliseconds depending on the source. */
export function toActivityMs(timestamp: number | undefined): number {
  if (!timestamp || timestamp <= 0) return 0
  return timestamp < 1_000_000_000_000 ? timestamp * 1000 : timestamp
}

export function sessionActivityMs(session: Session): number {
  return Math.max(
    toActivityMs(session.updated_at),
    toActivityMs(session.last_message_at),
    toActivityMs(session.created_at)
  )
}

/**
 * Flatten every project's sessions into rows. `computeStatus` and `getPlan`
 * are injected so the derivation stays independent of the Zustand store.
 */
export function buildLiveRows(
  entries: AllSessionsEntry[],
  computeStatus: (session: Session) => SessionStatus,
  getPlan: (session: Session) => LivePlanItem[] = () => [],
  getError: (session: Session) => string | null | undefined = () => null
): LiveSessionRow[] {
  const rows: LiveSessionRow[] = []
  for (const entry of entries) {
    for (const session of entry.sessions) {
      if (session.archived_at) continue
      const status = computeStatus(session)
      rows.push({
        key: `${entry.serverId ?? ''}:${session.id}`,
        session,
        badge: getSessionLiveBadge(status, session, getError(session)),
        status,
        projectId: entry.project_id,
        projectName: entry.project_name,
        worktreeId: entry.worktree_id,
        worktreeName: entry.worktree_name,
        worktreePath: entry.worktree_path,
        serverId: entry.serverId,
        activityAt: sessionActivityMs(session),
        plan: getPlan(session),
      })
    }
  }
  return rows
}

/** Sessions that need an answer: the queue shown at the top, newest last. */
export function getAttentionQueue(rows: LiveSessionRow[]): LiveSessionRow[] {
  return rows
    .filter(row => row.badge === 'waiting')
    .sort((a, b) => a.activityAt - b.activityAt)
}

/** Rows ordered waiting, failed, working, done; newest first inside a group. */
export function sortLiveRows(rows: LiveSessionRow[]): LiveSessionRow[] {
  return [...rows].sort(
    (a, b) =>
      LIVE_BADGE_RANK[a.badge] - LIVE_BADGE_RANK[b.badge] ||
      b.activityAt - a.activityAt
  )
}

export function countByBadge(
  rows: LiveSessionRow[]
): Record<LiveBadge, number> {
  const counts: Record<LiveBadge, number> = {
    working: 0,
    waiting: 0,
    done: 0,
    failed: 0,
  }
  for (const row of rows) counts[row.badge] += 1
  return counts
}

export interface LiveProjectGroup {
  projectId: string
  projectName: string
  serverId?: string
  rows: LiveSessionRow[]
}

/** Group sorted rows per project; projects with attention come first. */
export function groupRowsByProject(rows: LiveSessionRow[]): LiveProjectGroup[] {
  const groups = new Map<string, LiveProjectGroup>()
  for (const row of sortLiveRows(rows)) {
    const key = `${row.serverId ?? ''}:${row.projectId}`
    const group = groups.get(key) ?? {
      projectId: row.projectId,
      projectName: row.projectName,
      serverId: row.serverId,
      rows: [],
    }
    group.rows.push(row)
    groups.set(key, group)
  }
  return [...groups.values()]
}

export interface LiveGitSummary {
  ahead: number
  unpushed: number
  added: number
  removed: number
}

/** Git figures the client already caches on a worktree; null when none. */
export function summarizeWorktreeGit(
  worktree: Pick<
    Worktree,
    | 'cached_ahead_count'
    | 'cached_unpushed_count'
    | 'cached_uncommitted_added'
    | 'cached_uncommitted_removed'
  >
): LiveGitSummary | null {
  const summary = {
    ahead: worktree.cached_ahead_count ?? 0,
    unpushed: worktree.cached_unpushed_count ?? 0,
    added: worktree.cached_uncommitted_added ?? 0,
    removed: worktree.cached_uncommitted_removed ?? 0,
  }
  const hasData =
    summary.ahead > 0 ||
    summary.unpushed > 0 ||
    summary.added > 0 ||
    summary.removed > 0
  return hasData ? summary : null
}

/** Compact "5m", "3h", "2d" age label. */
export function formatAge(activityMs: number, now = Date.now()): string {
  if (!activityMs) return ''
  const diff = Math.max(0, now - activityMs)
  const minute = 60_000
  if (diff < minute) return 'now'
  if (diff < 60 * minute) return `${Math.floor(diff / minute)}m`
  if (diff < 24 * 60 * minute) return `${Math.floor(diff / (60 * minute))}h`
  return `${Math.floor(diff / (24 * 60 * minute))}d`
}
