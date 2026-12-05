import { useCallback, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { translate } from '@/i18n'
import { usePreferences } from '@/services/preferences'
import { projectsQueryKeys, useCreateWorktree } from '@/services/projects'
import {
  createTaskButtonDeps,
  logTaskButtonError,
  runTaskButton,
} from '@/lib/task-buttons'
import type { TaskButton } from '@/types/preferences'
import type { Worktree } from '@/types/projects'

/**
 * Click handler shared by the Tasks tab and the mobile menu. `getTargetId`
 * returns the worktree the buttons point at (read at click time); the worktree
 * comes from the project's cached list, status absent => 'ready'.
 */
export function useRunTaskButton(
  projectId: string | null,
  getTargetId: () => string | null
) {
  const { data: preferences } = usePreferences()
  const createWorktree = useCreateWorktree()
  const queryClient = useQueryClient()
  const [runningId, setRunningId] = useState<string | null>(null)

  const run = useCallback(
    async (button: TaskButton) => {
      if (!projectId) return
      setRunningId(button.id)
      try {
        await runTaskButton(button, projectId, preferences, {
          ...createTaskButtonDeps(createWorktree.mutateAsync, preferences, () =>
            toast.info(translate('tasks.noAuthorSession'))
          ),
          getSelectedWorktree: () => {
            const targetId = getTargetId()
            const target = queryClient
              .getQueryData<Worktree[]>(projectsQueryKeys.worktrees(projectId))
              ?.find(worktree => worktree.id === targetId)
            // Server-backed worktrees can omit the client-side status.
            return target && { ...target, status: target.status ?? 'ready' }
          },
        })
      } catch (error) {
        logTaskButtonError(button, error)
        toast.error(translate('tasks.runFailed', { label: button.label }), {
          description: error instanceof Error ? error.message : String(error),
        })
      } finally {
        setRunningId(null)
      }
    },
    [
      projectId,
      getTargetId,
      preferences,
      createWorktree.mutateAsync,
      queryClient,
    ]
  )

  return { run, runningId }
}
