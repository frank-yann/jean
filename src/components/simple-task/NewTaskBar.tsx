import { useCallback, useState } from 'react'
import { Loader2 } from '@/components/icons/reicon'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { NativeSelect } from '@/components/ui/native-select'
import { getBackendPlainLabel } from '@/components/ui/backend-label'
import { useInstalledBackends } from '@/hooks/useInstalledBackends'
import { usePreferences } from '@/services/preferences'
import { useCreateWorktree } from '@/services/projects'
import { createSimpleTaskDeps, runSimpleTask } from '@/lib/simple-task'
import { useT } from '@/i18n'
import { logger } from '@/lib/logger'
import type { CliBackend } from '@/types/preferences'

/**
 * Entry of the simple mode: a text and an engine. The
 * worktree and its branch are created behind the scenes; nothing about Git is
 * shown. Rendered only when `preferences.simple_task_mode` is on.
 */
export function NewTaskBar({ projectId }: { projectId: string }) {
  const t = useT()
  const { data: preferences } = usePreferences()
  const createWorktree = useCreateWorktree()
  const { installedBackends } = useInstalledBackends()
  const [text, setText] = useState('')
  const [chosenBackend, setChosenBackend] = useState<CliBackend | null>(null)
  const [running, setRunning] = useState(false)

  const defaultBackend = (preferences?.default_backend ??
    'claude') as CliBackend
  const backend = chosenBackend ?? defaultBackend
  const options = installedBackends.includes(backend)
    ? installedBackends
    : [backend, ...installedBackends]

  const submit = useCallback(async () => {
    if (!text.trim() || running) return
    setRunning(true)
    try {
      await runSimpleTask(
        { text, projectId, backend },
        preferences,
        createSimpleTaskDeps(createWorktree.mutateAsync, preferences)
      )
      setText('')
    } catch (error) {
      logger.error('Simple task failed', { error })
      toast.error(t('simpleTask.startFailed'), {
        description: error instanceof Error ? error.message : String(error),
      })
    } finally {
      setRunning(false)
    }
  }, [
    text,
    running,
    projectId,
    backend,
    preferences,
    createWorktree.mutateAsync,
    t,
  ])

  if (!preferences?.simple_task_mode) return null

  return (
    <form
      data-testid="new-task-bar"
      className="flex shrink-0 flex-wrap items-end gap-2 border-b border-border/50 px-4 py-3"
      onSubmit={event => {
        event.preventDefault()
        void submit()
      }}
    >
      <Textarea
        data-testid="new-task-text"
        aria-label={t('simpleTask.label')}
        placeholder={t('simpleTask.placeholder')}
        className="min-h-10 flex-1 basis-64"
        rows={2}
        value={text}
        disabled={running}
        onChange={event => setText(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
            event.preventDefault()
            void submit()
          }
        }}
      />
      <NativeSelect
        data-testid="new-task-engine"
        aria-label={t('simpleTask.engine')}
        value={backend}
        disabled={running}
        onChange={event => setChosenBackend(event.target.value as CliBackend)}
      >
        {options.map(item => (
          <option key={item} value={item}>
            {getBackendPlainLabel(item)}
          </option>
        ))}
      </NativeSelect>
      <Button
        type="submit"
        data-testid="new-task-submit"
        disabled={running || !text.trim()}
      >
        {running ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
        {t('simpleTask.submit')}
      </Button>
    </form>
  )
}
