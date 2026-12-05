import { useCallback } from 'react'
import { ChevronDown, Loader2 } from '@/components/icons/reicon'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useT } from '@/i18n'
import { usePreferences } from '@/services/preferences'
import { useProjectsStore } from '@/store/projects-store'
import { groupTaskButtons, normalizeTaskButtons } from '@/lib/task-buttons'
import { useRunTaskButton } from './use-run-task-button'

/** Mobile replacement of the Tasks tab: one compact "Tasks" menu. */
export function TaskButtonsMenu({ projectId }: { projectId: string }) {
  const t = useT()
  const { data: preferences } = usePreferences()
  const getTargetId = useCallback(
    () => useProjectsStore.getState().selectedWorktreeId,
    []
  )
  const { run, runningId } = useRunTaskButton(projectId, getTargetId)
  const groups = groupTaskButtons(
    normalizeTaskButtons(preferences?.task_buttons)
  )
  if (groups.length === 0) return null
  const showTitles = groups.some(g => g.group !== null)

  return (
    <div
      data-testid="task-buttons-menu"
      className="flex shrink-0 items-center border-b border-border/50 px-4 py-1.5"
    >
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={runningId !== null}
          >
            {runningId !== null && (
              <Loader2 className="mr-1.5 size-3.5 animate-spin" />
            )}
            {t('tasks.tab')}
            <ChevronDown className="ml-1 size-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="max-h-[60vh]">
          {groups.map(({ group, buttons }, index) => (
            <div key={group ?? '__other'}>
              {index > 0 && <DropdownMenuSeparator />}
              {showTitles && (
                <DropdownMenuLabel className="text-[10px] uppercase text-muted-foreground">
                  {group ?? t('tasks.other')}
                </DropdownMenuLabel>
              )}
              {buttons.map(button => (
                <DropdownMenuItem
                  key={button.id}
                  title={button.prompt}
                  onSelect={() => void run(button)}
                >
                  {button.icon && <span aria-hidden="true">{button.icon}</span>}
                  <span className="truncate">{button.label}</span>
                </DropdownMenuItem>
              ))}
            </div>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
