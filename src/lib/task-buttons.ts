import { invoke } from '@/lib/transport'
import { logger } from '@/lib/logger'
import { resolveBackend } from '@/lib/model-utils'
import { useChatStore } from '@/store/chat-store'
import { useProjectsStore } from '@/store/projects-store'
import type { Session } from '@/types/chat'
import type { Worktree } from '@/types/projects'
import type { AppPreferences, TaskButton } from '@/types/preferences'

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
  /** Current state of a worktree, used to wait for `ready`. */
  getWorktree: (worktreeId: string) => Promise<Worktree>
  createSession: (args: {
    worktreeId: string
    worktreePath: string
    name: string
    backend?: string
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

export function taskButtonSessionName(button: TaskButton): string {
  return button.label.trim() || button.id
}

/** Keep only well-formed buttons (id, label and prompt are required). */
export function normalizeTaskButtons(
  buttons: TaskButton[] | undefined | null
): TaskButton[] {
  return (buttons ?? []).filter(
    button =>
      !!button &&
      typeof button.id === 'string' &&
      button.id.trim() !== '' &&
      typeof button.label === 'string' &&
      button.label.trim() !== '' &&
      typeof button.prompt === 'string' &&
      button.prompt.trim() !== ''
  )
}

async function waitForWorktreeReady(
  worktree: Worktree,
  deps: TaskButtonDeps
): Promise<Worktree> {
  let current = worktree
  const started = Date.now()
  while (current.status && current.status !== 'ready') {
    if (current.status === 'error' || current.status === 'deleting') {
      throw new Error(`Worktree ${current.name} is ${current.status}`)
    }
    if (Date.now() - started > READY_TIMEOUT_MS) {
      throw new Error(`Worktree ${current.name} not ready after 2 minutes`)
    }
    await deps.sleep(READY_POLL_MS)
    current = await deps.getWorktree(worktree.id)
  }
  return current
}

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

  let worktree = button.create_worktree
    ? await deps.createWorktree({ projectId, customName: name })
    : await deps.openBaseWorktree(projectId)
  worktree = await waitForWorktreeReady(worktree, deps)

  const session = await deps.createSession({
    worktreeId: worktree.id,
    worktreePath: worktree.path,
    name,
    backend,
  })

  await deps.sendPrompt({
    worktreeId: worktree.id,
    worktreePath: worktree.path,
    sessionId: session.id,
    message: button.prompt,
    model,
    backend,
    effortLevel: button.effort?.trim() || undefined,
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
  preferences: AppPreferences | undefined
): TaskButtonDeps {
  return {
    createWorktree: ({ projectId, customName }) =>
      createWorktreeMutation({ projectId, customName, background: true }),
    openBaseWorktree: projectId =>
      invoke<Worktree>('create_base_session', { projectId }),
    getWorktree: worktreeId => invoke<Worktree>('get_worktree', { worktreeId }),
    createSession: ({ worktreeId, worktreePath, name, backend }) =>
      invoke<Session>('create_session', {
        worktreeId,
        worktreePath,
        name,
        backend,
      }),
    sendPrompt: async ({
      worktreeId,
      worktreePath,
      sessionId,
      message,
      model,
      backend,
      effortLevel,
    }) => {
      await invoke('start_background_investigation', {
        worktreeId,
        worktreePath,
        message,
        model,
        backend,
        effortLevel,
        sessionId,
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
