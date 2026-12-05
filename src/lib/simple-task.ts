import { invoke } from '@/lib/transport'
import { logger } from '@/lib/logger'
import { openMagicPromptInTerminal } from '@/lib/magic-prompt-session'
import { resolveDefaultModelForBackend } from '@/lib/session-defaults'
import { useChatStore } from '@/store/chat-store'
import { useProjectsStore } from '@/store/projects-store'
import type { ExecutionMode, Session, WorktreeSessions } from '@/types/chat'
import type { Worktree } from '@/types/projects'
import type {
  AppPreferences,
  CliBackend,
  NewSessionKind,
} from '@/types/preferences'

/**
 * "New task" in simple mode: one text and one engine. Jean creates the
 * worktree (and its branch) by itself, starts the session in it and sends the
 * text. The person never sees a branch or a worktree.
 */

/** Side effects of a task, injected so the call order is unit-testable. */
export interface SimpleTaskDeps {
  createWorktree: (args: {
    projectId: string
    customName: string
  }) => Promise<Worktree>
  getWorktree: (worktreeId: string) => Promise<Worktree>
  /** Starts the native CLI in the worktree with the text; null = not possible. */
  openNativeSession: (args: {
    newSessionKind: NewSessionKind
    worktreeId: string
    worktreePath: string
    name: string
    prompt: string
    backend: CliBackend
    executionMode: ExecutionMode
  }) => Promise<Session | null>
  /** Id of the worktree's initial (empty) session, null when it has none. */
  getInitialSessionId: (args: {
    worktreeId: string
    worktreePath: string
  }) => Promise<string | null>
  /** Closes a session; an empty one is removed outright. */
  closeSession: (args: {
    worktreeId: string
    worktreePath: string
    sessionId: string
  }) => Promise<void>
  /** The worktree's initial Jean Chat session, renamed to `name`. */
  prepareSession: (args: {
    worktreeId: string
    worktreePath: string
    name: string
    backend: CliBackend
  }) => Promise<Session>
  sendPrompt: (args: {
    worktreeId: string
    worktreePath: string
    sessionId: string
    message: string
    model: string
    backend: CliBackend
    executionMode: ExecutionMode
  }) => Promise<void>
  openSession: (args: {
    worktreeId: string
    worktreePath: string
    sessionId: string
  }) => void
  sleep: (ms: number) => Promise<void>
}

export interface SimpleTaskInput {
  text: string
  projectId: string
  /** Engine (CLI backend) chosen for the task. */
  backend: CliBackend
}

const READY_POLL_MS = 500
const READY_TIMEOUT_MS = 120_000
const WORKTREE_SLUG_MAX = 32
const SESSION_NAME_MAX = 60

/** ASCII, git-safe slug of a free text. */
export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** Worktree/branch name derived from the task text, unique by timestamp. */
export function simpleTaskWorktreeName(
  text: string,
  now: Date = new Date()
): string {
  const base =
    slugify(text).slice(0, WORKTREE_SLUG_MAX).replace(/-+$/g, '') || 'tache'
  const pad = (n: number) => String(n).padStart(2, '0')
  const stamp = `${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  return `${base}-${stamp}`
}

/** Session title: the first line of the text, shortened. */
export function simpleTaskSessionName(text: string): string {
  const line = text.trim().split('\n')[0]?.trim() ?? ''
  if (line.length <= SESSION_NAME_MAX) return line || 'Tâche'
  return `${line.slice(0, SESSION_NAME_MAX - 1).trimEnd()}…`
}

/**
 * Title shown for a worktree in simple mode: the readable task name (the name
 * of its first session) instead of the slug + timestamp worktree name. Falls
 * back to the worktree name outside simple mode, for the base session, and
 * while no session is known yet.
 */
export function simpleTaskDisplayName(
  worktree: Pick<Worktree, 'name'>,
  sessions: readonly Pick<Session, 'name' | 'order'>[] | undefined,
  simpleMode: boolean | undefined,
  isBase = false
): string {
  if (!simpleMode || isBase || !sessions?.length) return worktree.name
  const first = [...sessions].sort((a, b) => a.order - b.order)[0]
  return first?.name?.trim() || worktree.name
}

/**
 * Surface of the task: a native CLI session when the default new session kind
 * is a CLI (or a plain terminal), Jean Chat otherwise.
 */
export function isNativeTaskKind(
  kind: NewSessionKind | null | undefined
): boolean {
  return !!kind && kind !== 'chat'
}

/**
 * `create_worktree` returns before Git has created the directory, and the
 * backend registers the worktree only once it exists (`get_worktree` fails
 * until then). Poll until it is registered and ready: a native CLI started
 * earlier would not find its folder.
 */
async function waitForWorktreeReady(
  worktree: Worktree,
  deps: SimpleTaskDeps
): Promise<Worktree> {
  const started = Date.now()
  for (;;) {
    try {
      const current = await deps.getWorktree(worktree.id)
      if (current.status === 'error' || current.status === 'deleting') {
        throw new Error('La création de l’espace de travail a échoué')
      }
      if (!current.status || current.status === 'ready') return current
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.startsWith('La création de l’espace')
      ) {
        throw error
      }
      // Not registered yet: keep waiting.
    }
    if (Date.now() - started > READY_TIMEOUT_MS) {
      throw new Error('L’espace de travail n’est pas prêt après 2 minutes')
    }
    await deps.sleep(READY_POLL_MS)
  }
}

/**
 * Run a task: worktree (ready) -> session -> text -> open. For a native
 * session the worktree exists before the CLI starts, so the CLI runs in it.
 */
export async function runSimpleTask(
  input: SimpleTaskInput,
  preferences: Partial<AppPreferences> | undefined,
  deps: SimpleTaskDeps
): Promise<{ worktreeId: string; sessionId: string; native: boolean }> {
  const text = input.text.trim()
  if (!text) throw new Error('Le texte de la tâche est vide')

  const name = simpleTaskSessionName(text)
  const executionMode: ExecutionMode =
    preferences?.default_execution_mode ?? 'yolo'

  const created = await deps.createWorktree({
    projectId: input.projectId,
    customName: simpleTaskWorktreeName(text),
  })
  const worktree = await waitForWorktreeReady(created, deps)
  const target = { worktreeId: worktree.id, worktreePath: worktree.path }

  const kind = preferences?.default_new_session_kind
  if (isNativeTaskKind(kind)) {
    // The worktree starts with an empty "Session 1". The native session is
    // created next to it, so the empty one must not stay behind.
    const initialSessionId = await deps
      .getInitialSessionId(target)
      .catch(() => null)
    const native = await deps.openNativeSession({
      newSessionKind: kind as NewSessionKind,
      ...target,
      name,
      prompt: text,
      backend: input.backend,
      executionMode,
    })
    if (native) {
      if (initialSessionId && initialSessionId !== native.id) {
        await deps
          .closeSession({ ...target, sessionId: initialSessionId })
          .catch(error =>
            logger.warn('Could not remove the empty initial session', {
              error,
            })
          )
      }
      deps.openSession({ ...target, sessionId: native.id })
      return { worktreeId: worktree.id, sessionId: native.id, native: true }
    }
    logger.info('Native CLI unavailable for the task, using Jean Chat')
  }

  const session = await deps.prepareSession({
    ...target,
    name,
    backend: input.backend,
  })
  await deps.sendPrompt({
    ...target,
    sessionId: session.id,
    message: text,
    model: resolveDefaultModelForBackend(input.backend, preferences),
    backend: input.backend,
    executionMode,
  })
  deps.openSession({ ...target, sessionId: session.id })
  return { worktreeId: worktree.id, sessionId: session.id, native: false }
}

async function getInitialSession(
  worktreeId: string,
  worktreePath: string
): Promise<Session | undefined> {
  const sessions = await invoke<WorktreeSessions>('get_sessions', {
    worktreeId,
    worktreePath,
    includeMessageCounts: false,
  })
  return (
    sessions.sessions.find(s => s.id === sessions.active_session_id) ??
    sessions.sessions[0]
  )
}

/** Real dependencies: the backend commands the rest of the UI already uses. */
export function createSimpleTaskDeps(
  createWorktreeMutation: (args: {
    projectId: string
    customName?: string
    background?: boolean
  }) => Promise<Worktree>,
  preferences: AppPreferences | undefined
): SimpleTaskDeps {
  return {
    createWorktree: ({ projectId, customName }) =>
      createWorktreeMutation({ projectId, customName, background: true }),
    getWorktree: worktreeId => invoke<Worktree>('get_worktree', { worktreeId }),
    openNativeSession: args =>
      openMagicPromptInTerminal({
        newSessionKind: args.newSessionKind,
        worktreeId: args.worktreeId,
        worktreePath: args.worktreePath,
        name: args.name,
        prompt: args.prompt,
        promptBackend: args.backend,
        executionMode: args.executionMode,
      }),
    getInitialSessionId: async ({ worktreeId, worktreePath }) =>
      (await getInitialSession(worktreeId, worktreePath))?.id ?? null,
    closeSession: async ({ worktreeId, worktreePath, sessionId }) => {
      await invoke('close_session', { worktreeId, worktreePath, sessionId })
    },
    prepareSession: async ({ worktreeId, worktreePath, name, backend }) => {
      const initial = await getInitialSession(worktreeId, worktreePath)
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
      executionMode,
    }) => {
      await invoke('start_background_investigation', {
        worktreeId,
        worktreePath,
        message,
        model,
        backend,
        executionMode,
        sessionId,
        // The investigation "fix" directive must not apply to a user task.
        source: 'task_button',
        chromeEnabled: preferences?.chrome_enabled ?? false,
        aiLanguage: preferences?.ai_language,
      })
      const chat = useChatStore.getState()
      chat.registerWorktreePath(worktreeId, worktreePath)
      chat.setSelectedModel(sessionId, model)
      chat.setSelectedBackend(sessionId, backend)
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
