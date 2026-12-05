import { memo, useCallback, useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { Loader2, RefreshCw, X } from '@/components/icons/reicon'
import {
  getBackendIcon,
  type BackendIconComponent,
} from '@/components/ui/backend-label'
import type { Backend } from '@/types/chat'
import { cn } from '@/lib/utils'
import { useNow } from '@/hooks/useNow'
import { useChatStore } from '@/store/chat-store'
import { useProjectsStore } from '@/store/projects-store'
import { useUIStore } from '@/store/ui-store'
import { useWorktrees } from '@/services/projects'
import { useConsolidatedAllSessions } from '@/services/multi-server-sessions'
import { useCanvasStoreState } from '@/components/chat/hooks/useCanvasStoreState'
import { computeSessionCardData } from '@/components/chat/session-card-utils'
import type { Worktree } from '@/types/projects'
import {
  LIVE_BADGE_META,
  buildLiveRows,
  countByBadge,
  extractLivePlan,
  formatAge,
  getAttentionQueue,
  getLiveBackendName,
  groupRowsByProject,
  LIVE_TRACKING_REFETCH_MS,
  sortLiveRows,
  summarizeWorktreeGit,
  type LiveBadge,
  type LivePlanItem,
  type LiveSessionRow,
} from './live-tracking-state'

const HEADER_ICON_BUTTON =
  'inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50'

const PLAN_MARK: Record<LivePlanItem['status'], string> = {
  completed: '[x]',
  in_progress: '[~]',
  pending: '[ ]',
  cancelled: '[-]',
}

/** Same navigation as the unread bell: select project, open the session. */
function openSessionFromRow(row: LiveSessionRow) {
  const { selectedProjectId, selectProject } = useProjectsStore.getState()
  const { setActiveSession, clearActiveWorktree, setLastOpenedForProject } =
    useChatStore.getState()
  if (selectedProjectId !== row.projectId) selectProject(row.projectId)
  clearActiveWorktree()
  setActiveSession(row.worktreeId, row.session.id, { markOpened: false })
  setLastOpenedForProject(row.projectId, row.worktreeId, row.session.id)
  useUIStore
    .getState()
    .markWorktreeForAutoOpenSession(row.worktreeId, row.session.id)
  useUIStore.getState().setLiveTrackingOpen(false)
}

function BadgeDot({ badge }: { badge: LiveBadge }) {
  const meta = LIVE_BADGE_META[badge]
  return (
    <span
      role="img"
      aria-label={meta.label}
      title={meta.label}
      data-badge={badge}
      className="shrink-0 text-sm leading-none"
    >
      {meta.emoji}
    </span>
  )
}

const BACKEND_ICONS: Record<Backend, BackendIconComponent> = {
  claude: getBackendIcon('claude'),
  codex: getBackendIcon('codex'),
  opencode: getBackendIcon('opencode'),
  cursor: getBackendIcon('cursor'),
  pi: getBackendIcon('pi'),
  commandcode: getBackendIcon('commandcode'),
  grok: getBackendIcon('grok'),
  kimi: getBackendIcon('kimi'),
  devin: getBackendIcon('devin'),
  antigravity: getBackendIcon('antigravity'),
  muse: getBackendIcon('muse'),
}

function EngineTag({ row }: { row: LiveSessionRow }) {
  const Icon = BACKEND_ICONS[row.session.backend ?? 'claude']
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
      <Icon className="size-3.5" aria-hidden />
      {getLiveBackendName(row.session.backend)}
    </span>
  )
}

function PlanChecklist({ items }: { items: LivePlanItem[] }) {
  return (
    <ul className="mt-1 space-y-0.5 pl-6 text-xs" data-testid="live-plan">
      {items.map((item, index) => (
        <li
          key={`${index}:${item.text}`}
          className={cn(
            'flex gap-1.5',
            item.status === 'completed' && 'text-muted-foreground line-through',
            item.status === 'in_progress' && 'font-medium text-foreground'
          )}
        >
          <span className="font-mono text-muted-foreground no-underline">
            {PLAN_MARK[item.status]}
          </span>
          <span className="min-w-0 break-words">{item.text}</span>
        </li>
      ))}
    </ul>
  )
}

const SessionLine = memo(function SessionLine({
  row,
  now,
  showProject,
}: {
  row: LiveSessionRow
  now: number
  showProject: boolean
}) {
  return (
    <li className="px-3 py-1.5" data-testid="live-row" data-badge={row.badge}>
      <button
        type="button"
        onClick={() => openSessionFromRow(row)}
        className="flex w-full min-w-0 items-center gap-2 rounded-md text-left hover:bg-accent/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`Open session ${row.session.name}`}
      >
        <BadgeDot badge={row.badge} />
        <span className="min-w-0 flex-1 truncate text-sm">
          {row.session.name}
          <span className="text-muted-foreground">
            {' '}
            · {showProject ? `${row.projectName} / ` : ''}
            {row.worktreeName}
          </span>
        </span>
        <EngineTag row={row} />
        <span className="w-8 shrink-0 text-right text-xs text-muted-foreground">
          {formatAge(row.activityAt, now)}
        </span>
      </button>
      {row.plan.length > 0 && <PlanChecklist items={row.plan} />}
    </li>
  )
})

function GitLine({ worktree }: { worktree: Worktree }) {
  const git = summarizeWorktreeGit(worktree)
  if (!git) return null
  return (
    <li className="flex items-center gap-2 px-3 py-0.5 text-xs text-muted-foreground">
      <span className="truncate">{worktree.name}</span>
      {git.ahead > 0 && <span>{git.ahead} commit(s) ahead</span>}
      {git.unpushed > 0 && <span>{git.unpushed} unpushed</span>}
      {(git.added > 0 || git.removed > 0) && (
        <span>
          <span className="text-success">+{git.added}</span>{' '}
          <span className="text-destructive">-{git.removed}</span> uncommitted
        </span>
      )}
    </li>
  )
}

function ProjectGroupView({
  projectId,
  projectName,
  serverId,
  rows,
  now,
}: {
  projectId: string
  projectName: string
  serverId?: string
  rows: LiveSessionRow[]
  now: number
}) {
  // Shares the cache the sidebar and canvas already fill; remote servers keep
  // their own caches, so only local projects ask here.
  const { data: worktrees } = useWorktrees(projectId, { enabled: !serverId })
  const worktreeIds = new Set(rows.map(row => row.worktreeId))
  const gitLines = (worktrees ?? []).filter(
    w => worktreeIds.has(w.id) && summarizeWorktreeGit(w)
  )
  return (
    <section data-testid="live-project">
      <h3 className="px-3 pt-3 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {projectName}
      </h3>
      <ul>
        {rows.map(row => (
          <SessionLine key={row.key} row={row} now={now} showProject={false} />
        ))}
      </ul>
      {gitLines.length > 0 && (
        <ul aria-label="Recent git activity">
          {gitLines.map(w => (
            <GitLine key={w.id} worktree={w} />
          ))}
        </ul>
      )}
    </section>
  )
}

export function LiveTrackingModal() {
  const open = useUIStore(state => state.liveTrackingOpen)
  const setOpen = useUIStore(state => state.setLiveTrackingOpen)
  const queryClient = useQueryClient()
  const storeState = useCanvasStoreState()
  const sessionErrors = useChatStore(state => state.errors)
  // Poll every 5 s only while the view is open (enabled=false costs nothing).
  const { data, isLoading, isFetching } = useConsolidatedAllSessions(open, {
    refetchIntervalMs: LIVE_TRACKING_REFETCH_MS,
  })
  const now = useNow(open)

  const rows = useMemo(
    () =>
      buildLiveRows(
        data?.entries ?? [],
        session => computeSessionCardData(session, storeState).status,
        session =>
          extractLivePlan(session, storeState.activeToolCalls[session.id]),
        session => sessionErrors[session.id]
      ),
    [data, storeState, sessionErrors]
  )
  const counts = useMemo(() => countByBadge(rows), [rows])
  const queue = useMemo(() => getAttentionQueue(rows), [rows])
  const groups = useMemo(() => groupRowsByProject(rows), [rows])
  const recent = useMemo(
    () => sortLiveRows(rows).sort((a, b) => b.activityAt - a.activityAt),
    [rows]
  )

  const handleRefresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['all-sessions'] })
  }, [queryClient])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        showCloseButton={false}
        className="!w-screen !h-dvh !max-w-screen !max-h-none !rounded-none gap-0 p-0 sm:!w-[calc(100vw-4rem)] sm:!max-w-[calc(100vw-4rem)] sm:!h-[85vh] sm:!rounded-lg flex flex-col overflow-hidden"
      >
        <div className="flex h-10 shrink-0 items-center gap-3 border-b border-border px-3">
          <DialogTitle className="min-w-0 truncate text-sm font-medium">
            Live tracking
          </DialogTitle>
          <DialogDescription className="sr-only">
            Every session of every project with its current state.
          </DialogDescription>
          <div
            className="flex min-w-0 flex-1 items-center gap-3 text-xs text-muted-foreground"
            data-testid="live-counts"
          >
            {(['waiting', 'working', 'failed', 'done'] as const).map(badge => (
              <span key={badge} className="whitespace-nowrap">
                {LIVE_BADGE_META[badge].emoji} {counts[badge]}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isFetching}
            aria-label="Refresh live tracking"
            className={HEADER_ICON_BUTTON}
          >
            <RefreshCw
              className={cn('size-3.5', isFetching && 'animate-spin')}
            />
          </button>
          <DialogClose aria-label="Close" className={HEADER_ICON_BUTTON}>
            <X className="size-3.5" />
          </DialogClose>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pb-3">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : rows.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No sessions yet
            </div>
          ) : (
            <>
              <section
                data-testid="live-queue"
                className="border-b border-border bg-muted/30 pb-2"
              >
                <h3 className="px-3 pt-3 pb-1 text-xs font-semibold tracking-wide uppercase">
                  {LIVE_BADGE_META.waiting.emoji} Waiting for you (
                  {queue.length})
                </h3>
                {queue.length === 0 ? (
                  <p className="px-3 py-1 text-sm text-muted-foreground">
                    Nothing is waiting for your reply.
                  </p>
                ) : (
                  <ul>
                    {queue.map(row => (
                      <SessionLine
                        key={row.key}
                        row={row}
                        now={now}
                        showProject
                      />
                    ))}
                  </ul>
                )}
              </section>

              {groups.map(group => (
                <ProjectGroupView
                  key={`${group.serverId ?? ''}:${group.projectId}`}
                  projectId={group.projectId}
                  projectName={group.projectName}
                  serverId={group.serverId}
                  rows={group.rows}
                  now={now}
                />
              ))}

              <section data-testid="live-recent">
                <h3 className="px-3 pt-3 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Recent activity
                </h3>
                <ul>
                  {recent.slice(0, 8).map(row => (
                    <SessionLine
                      key={`recent:${row.key}`}
                      row={{ ...row, plan: [] }}
                      now={now}
                      showProject
                    />
                  ))}
                </ul>
              </section>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
