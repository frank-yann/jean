import { useCallback, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Loader2 } from '@/components/icons/reicon'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { usePreferences } from '@/services/preferences'
import { projectsQueryKeys, useCreateWorktree } from '@/services/projects'
import { useProjectsStore } from '@/store/projects-store'
import {
  createTaskButtonDeps,
  logTaskButtonError,
  normalizeTaskButtons,
  runTaskButton,
} from '@/lib/task-buttons'
import type { TaskButton } from '@/types/preferences'
import type { Worktree } from '@/types/projects'

/**
 * Quick-action buttons configured in `preferences.task_buttons`. One click
 * runs the task: (worktree) -> session -> prompt, then opens the session.
 */
export function TaskButtonsBar({ projectId }: { projectId: string }) {
  const { data: preferences } = usePreferences()
  const createWorktree = useCreateWorktree()
  const queryClient = useQueryClient()
  const [runningId, setRunningId] = useState<string | null>(null)
  const buttons = normalizeTaskButtons(preferences?.task_buttons)

  const handleClick = useCallback(
    async (button: TaskButton) => {
      setRunningId(button.id)
      try {
        await runTaskButton(button, projectId, preferences, {
          ...createTaskButtonDeps(createWorktree.mutateAsync, preferences),
          getSelectedWorktree: () => {
            const { selectedWorktreeId } = useProjectsStore.getState()
            const selected = queryClient
              .getQueryData<Worktree[]>(projectsQueryKeys.worktrees(projectId))
              ?.find(worktree => worktree.id === selectedWorktreeId)
            // Server-backed worktrees can omit the client-side status.
            return (
              selected && { ...selected, status: selected.status ?? 'ready' }
            )
          },
        })
      } catch (error) {
        logTaskButtonError(button, error)
        toast.error(`${button.label} failed`, {
          description: error instanceof Error ? error.message : String(error),
        })
      } finally {
        setRunningId(null)
      }
    },
    [projectId, preferences, createWorktree.mutateAsync, queryClient]
  )

  if (buttons.length === 0) return null

  return (
    <div
      data-testid="task-buttons-bar"
      className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border/50 px-4 py-2"
    >
      {buttons.map(button => (
        <Button
          key={button.id}
          type="button"
          variant="outline"
          size="sm"
          disabled={runningId !== null}
          onClick={() => void handleClick(button)}
          title={button.prompt}
        >
          {runningId === button.id ? (
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
          ) : button.icon ? (
            <span className="mr-1.5" aria-hidden="true">
              {button.icon}
            </span>
          ) : null}
          {button.label}
        </Button>
      ))}
    </div>
  )
}
