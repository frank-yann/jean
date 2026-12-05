import { useCallback } from 'react'
import { Loader2 } from '@/components/icons/reicon'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'
import { useChatStore } from '@/store/chat-store'
import { useProjectsStore } from '@/store/projects-store'
import { useUIStore } from '@/store/ui-store'
import { useProjects, useWorktree } from '@/services/projects'
import { usePreferences } from '@/services/preferences'
import { resolveRightPanelWorktreeId } from '@/lib/right-panel'
import {
  groupTaskButtons,
  normalizeTaskButtons,
  resolveTaskButtonTarget,
} from '@/lib/task-buttons'
import { useRunTaskButton } from './use-run-task-button'

/** Tasks tab of the right panel: task buttons grouped, one per line. */
export function TaskButtonsPanel() {
  const t = useT()
  const { data: preferences } = usePreferences()
  const sessionChatModalOpen = useUIStore(s => s.sessionChatModalOpen)
  const sessionChatModalWorktreeId = useUIStore(
    s => s.sessionChatModalWorktreeId
  )
  const activeWorktreeId = useChatStore(s => s.activeWorktreeId)
  const selectedWorktreeId = useProjectsStore(s => s.selectedWorktreeId)
  const selectedProjectId = useProjectsStore(s => s.selectedProjectId)
  const worktreeId = resolveRightPanelWorktreeId({
    sessionChatModalOpen,
    sessionChatModalWorktreeId,
    activeWorktreeId,
    selectedWorktreeId,
  })
  const { data: worktree } = useWorktree(worktreeId)
  const { data: projects = [] } = useProjects()
  const { projectId } = resolveTaskButtonTarget({
    worktree,
    selectedProjectId,
  })
  const project = projects.find(p => p.id === projectId)
  const getTargetId = useCallback(() => worktreeId, [worktreeId])
  const { run, runningId } = useRunTaskButton(projectId, getTargetId)
  const groups = groupTaskButtons(
    normalizeTaskButtons(preferences?.task_buttons)
  )
  const showTitles = groups.some(g => g.group !== null)
  const targetName = worktree?.name ?? t('tasks.targetBase')

  return (
    <div
      data-testid="task-buttons-panel"
      className="flex h-full flex-col gap-3 overflow-y-auto p-2"
    >
      <div
        className="truncate px-1 text-xs text-muted-foreground"
        title={project?.name}
      >
        {t('tasks.target')}: {targetName}
      </div>
      {!projectId ? (
        <div className="p-2 text-center text-xs text-muted-foreground">
          {t('tasks.noProject')}
        </div>
      ) : groups.length === 0 ? (
        <div className="p-2 text-center text-xs text-muted-foreground">
          {t('tasks.empty')}
        </div>
      ) : (
        groups.map(({ group, buttons }) => (
          <div key={group ?? '__other'} className="flex flex-col gap-0.5">
            {showTitles && (
              <div className="px-1 pb-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground/70">
                {group ?? t('tasks.other')}
              </div>
            )}
            {buttons.map(button => (
              <Button
                key={button.id}
                type="button"
                variant="ghost"
                size="sm"
                className="w-full justify-start"
                disabled={runningId !== null}
                onClick={() => void run(button)}
                title={button.prompt}
              >
                {runningId === button.id ? (
                  <Loader2 className="size-3.5 shrink-0 animate-spin" />
                ) : button.icon ? (
                  <span className="shrink-0" aria-hidden="true">
                    {button.icon}
                  </span>
                ) : null}
                <span className="truncate">{button.label}</span>
              </Button>
            ))}
          </div>
        ))
      )}
    </div>
  )
}
