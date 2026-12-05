import { invoke } from '@/lib/transport'
import { isNeverUsedChatSession } from '@/components/chat/session-lifecycle'
import { logger } from '@/lib/logger'
import { resolveBackend } from '@/lib/model-utils'
import { useChatStore } from '@/store/chat-store'
import { useProjectsStore } from '@/store/projects-store'
import type { Session, WorktreeSessions } from '@/types/chat'
import type { Worktree } from '@/types/projects'
import type { AppPreferences, TaskButton } from '@/types/preferences'
import type { ExecutionMode } from '@/types/chat'

/**
 * Side effects a task button needs. Injected so the call order
 * (worktree -> session -> message -> open) is unit-testable.
 */
export interface TaskButtonDeps {
  /** New worktree for the project (returns once creation has started). */
  createWorktree: (args: {
    projectId: string
    customName: string
  }) => Promise<Worktree>
  /** Base session worktree of the project (created when missing). */
  openBaseWorktree: (projectId: string) => Promise<Worktree>
  /** Worktree selected in the UI when the button is clicked. */
  getSelectedWorktree?: () => Worktree | undefined
  /** Current state of a worktree, used to wait for `ready`. */
  getWorktree: (worktreeId: string) => Promise<Worktree>
  /**
   * Reuse the initial session when available, or create a fresh child for
   * a passive return to the active chat session.
   */
  prepareSession: (args: {
    worktreeId: string
    worktreePath: string
    name: string
    backend?: string
    returnToParent?: boolean
  }) => Promise<Session>
  /** Persist selections on the session and send the prompt. */
  sendPrompt: (args: {
    worktreeId: string
    worktreePath: string
    sessionId: string
    message: string
    model: string
    backend: string
    effortLevel?: string
    executionMode?: ExecutionMode
  }) => Promise<void>
  openSession: (args: {
    worktreeId: string
    worktreePath: string
    sessionId: string
  }) => void
  sleep: (ms: number) => Promise<void>
}

const READY_POLL_MS = 500
const READY_TIMEOUT_MS = 120_000

/** Git-safe worktree/branch name: ascii slug plus a timestamp for uniqueness. */
export function taskButtonWorktreeName(
  button: TaskButton,
  now: Date = new Date()
): string {
  const slug = (value: string) =>
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
  const base = slug(button.label) || slug(button.id) || 'task'
  const pad = (n: number) => String(n).padStart(2, '0')
  const stamp = `${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  return `${base}-${stamp}`
}

export function taskButtonSessionName(button: TaskButton): string {
  return button.label.trim() || button.id
}

/** Keep only well-formed buttons (id, label and prompt are required). */
export function normalizeTaskButtons(
  buttons: TaskButton[] | undefined | null
): TaskButton[] {
  return (buttons ?? [])
    .filter(
      button =>
        !!button &&
        typeof button.id === 'string' &&
        button.id.trim() !== '' &&
        typeof button.label === 'string' &&
        button.label.trim() !== '' &&
        typeof button.prompt === 'string' &&
        button.prompt.trim() !== ''
    )
    .map(button => {
      const group = typeof button.group === 'string' ? button.group.trim() : ''
      const { group: _group, ...rest } = button
      void _group
      return group ? { ...rest, group } : rest
    })
}

export interface TaskButtonGroup {
  /** `null` = buttons without a group (shown under "Other"). */
  group: string | null
  buttons: TaskButton[]
}

/**
 * Group buttons for display. Named groups keep the order of their first
 * button; ungrouped buttons come last. Expects normalized buttons.
 */
export function groupTaskButtons(buttons: TaskButton[]): TaskButtonGroup[] {
  const named = new Map<string, TaskButton[]>()
  const other: TaskButton[] = []
  for (const button of buttons) {
    if (!button.group) {
      other.push(button)
      continue
    }
    const list = named.get(button.group)
    if (list) list.push(button)
    else named.set(button.group, [button])
  }
  const groups: TaskButtonGroup[] = [...named].map(([group, list]) => ({
    group,
    buttons: list,
  }))
  if (other.length > 0) groups.push({ group: null, buttons: other })
  return groups
}

/**
 * Where the task buttons run: the project of the targeted worktree, else the
 * selected project. No worktree = the project base session.
 */
export function resolveTaskButtonTarget(args: {
  worktree: Pick<Worktree, 'project_id'> | null | undefined
  selectedProjectId: string | null
}): { projectId: string | null } {
  return { projectId: args.worktree?.project_id ?? args.selectedProjectId }
}

/**
 * `create_worktree` returns before Git has created the directory, and the
 * backend registers the worktree only once it exists (`get_worktree` fails
 * until then, and `status` is empty). Poll until it is registered and ready:
 * a native CLI started earlier would not find its folder. A worktree already
 * reported `ready` is returned as is.
 */
export async function waitForWorktreeReady(
  worktree: Worktree,
  deps: Pick<TaskButtonDeps, 'getWorktree' | 'sleep'>
): Promise<Worktree> {
  if (worktree.status === 'ready') return worktree
  const started = Date.now()
  for (;;) {
    try {
      const current = await deps.getWorktree(worktree.id)
      if (current.status === 'error' || current.status === 'deleting') {
        throw new WorktreeFailedError(
          `Worktree ${current.name} is ${current.status}`
        )
      }
      if (!current.status || current.status === 'ready') return current
    } catch (error) {
      if (error instanceof WorktreeFailedError) throw error
      // Not registered yet: keep waiting.
    }
    if (Date.now() - started > READY_TIMEOUT_MS) {
      throw new Error(`Worktree ${worktree.name} not ready after 2 minutes`)
    }
    await deps.sleep(READY_POLL_MS)
  }
}

class WorktreeFailedError extends Error {}

/**
 * Run a task button: (optional) worktree, then session, then prompt, then open
 * the session. Backend and model come from the button, falling back to the
 * user's selected model.
 */
export async function runTaskButton(
  button: TaskButton,
  projectId: string,
  preferences: Pick<AppPreferences, 'selected_model'> | undefined,
  deps: TaskButtonDeps
): Promise<{ worktreeId: string; sessionId: string }> {
  const model = button.model?.trim() || preferences?.selected_model || 'sonnet'
  const backend = button.backend?.trim() || resolveBackend(model)
  const name = taskButtonSessionName(button)

  let worktree: Worktree
  if (button.create_worktree) {
    worktree = await deps.createWorktree({
      projectId,
      customName: taskButtonWorktreeName(button),
    })
  } else {
    const selected = deps.getSelectedWorktree?.()
    worktree =
      selected?.project_id === projectId &&
      selected.session_type !== 'base' &&
      selected.status === 'ready'
        ? selected
        : await deps.openBaseWorktree(projectId)
  }
  worktree = await waitForWorktreeReady(worktree, deps)

  const session = await deps.prepareSession({
    worktreeId: worktree.id,
    worktreePath: worktree.path,
    name,
    backend,
    ...(button.return_to_parent && { returnToParent: true }),
  })

  await deps.sendPrompt({
    worktreeId: worktree.id,
    worktreePath: worktree.path,
    sessionId: session.id,
    message: button.prompt,
    model,
    backend,
    effortLevel: button.effort?.trim() || undefined,
    executionMode: button.execution_mode ?? undefined,
  })

  deps.openSession({
    worktreeId: worktree.id,
    worktreePath: worktree.path,
    sessionId: session.id,
  })
  return { worktreeId: worktree.id, sessionId: session.id }
}

/**
 * Real dependencies: the same backend commands the UI uses for worktrees,
 * sessions and the background-send path of the investigation flow.
 */
export function createTaskButtonDeps(
  createWorktreeMutation: (args: {
    projectId: string
    customName?: string
    background?: boolean
  }) => Promise<Worktree>,
  preferences: AppPreferences | undefined,
  onNoAuthorSession: () => void
): TaskButtonDeps {
  return {
    createWorktree: ({ projectId, customName }) =>
      createWorktreeMutation({ projectId, customName, background: true }),
    openBaseWorktree: projectId =>
      invoke<Worktree>('create_base_session', { projectId }),
    getWorktree: worktreeId => invoke<Worktree>('get_worktree', { worktreeId }),
    prepareSession: async ({
      worktreeId,
      worktreePath,
      name,
      backend,
      returnToParent,
    }) => {
      const activeId = returnToParent
        ? useChatStore.getState().getActiveSession(worktreeId)
        : undefined
      const sessions = await invoke<WorktreeSessions>('get_sessions', {
        worktreeId,
        worktreePath,
        includeMessageCounts: false,
      })
      if (returnToParent) {
        const parent = sessions.sessions.find(
          session =>
            session.id === activeId &&
            session.primary_surface !== 'terminal' &&
            session.archived_at == null
        )
        if (!parent) onNoAuthorSession()
        return invoke<Session>('create_session', {
          worktreeId,
          worktreePath,
          name,
          backend,
          ...(parent ? { parentSessionId: parent.id } : {}),
        })
      }
      // Reuse only an empty chat session (e.g. the one a new worktree gets).
      // Never take over a terminal session or a session already in use: the
      // run would land where the user is not looking (D78).
      const initial = [
        sessions.sessions.find(s => s.id === sessions.active_session_id),
        sessions.sessions[0],
      ].find(
        (s): s is Session =>
          s != null && s.archived_at == null && isNeverUsedChatSession(s)
      )
      if (!initial) {
        return invoke<Session>('create_session', {
          worktreeId,
          worktreePath,
          name,
          backend,
        })
      }
      await invoke('rename_session', {
        worktreeId,
        worktreePath,
        sessionId: initial.id,
        newName: name,
      })
      return { ...initial, name }
    },
    sendPrompt: async ({
      worktreeId,
      worktreePath,
      sessionId,
      message,
      model,
      backend,
      effortLevel,
      executionMode,
    }) => {
      await invoke('start_background_investigation', {
        worktreeId,
        worktreePath,
        message,
        model,
        backend,
        effortLevel,
        executionMode,
        sessionId,
        // Distinct source: the yolo investigation fix directive must not apply to buttons.
        source: 'task_button',
        chromeEnabled: preferences?.chrome_enabled ?? false,
        aiLanguage: preferences?.ai_language,
      })
      const chat = useChatStore.getState()
      chat.registerWorktreePath(worktreeId, worktreePath)
      chat.setSelectedModel(sessionId, model)
      chat.setSelectedBackend(
        sessionId,
        backend as Parameters<typeof chat.setSelectedBackend>[1]
      )
      chat.setLastSentMessage(sessionId, message)
    },
    openSession: ({ worktreeId, worktreePath, sessionId }) => {
      useProjectsStore.getState().selectWorktree(worktreeId)
      useChatStore.getState().setActiveSession(worktreeId, sessionId)
      window.dispatchEvent(
        new CustomEvent('open-session-modal', {
          detail: { sessionId, worktreeId, worktreePath },
        })
      )
    },
    sleep: ms => new Promise(resolve => setTimeout(resolve, ms)),
  }
}

export function logTaskButtonError(button: TaskButton, error: unknown) {
  logger.error('Task button failed', { id: button.id, error })
}
