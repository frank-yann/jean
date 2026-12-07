/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MainWindowContent } from './MainWindowContent'
import { useSettingsTargetServerId } from '@/lib/settings-target'
import { useChatStore } from '@/store/chat-store'
import { useProjectsStore } from '@/store/projects-store'

// D89: on the desktop app, a project of a remote Jean server must show the
// task buttons and New task bar of that server, not the local preferences.

const projects = [
  { id: 'srv1:project-1', name: 'remote', path: '/srv/p', serverId: 'srv1' },
  { id: 'project-2', name: 'local', path: '/Users/p', serverId: 'local' },
]

vi.mock('@/lib/server-connections', () => ({
  useServerConnectionSnapshots: () => new Map(),
  reconnectRemoteServer: vi.fn(),
}))
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => true }))
vi.mock('@/services/projects', async importOriginal => ({
  ...(await importOriginal()),
  useProjects: () => ({ data: projects }),
}))
vi.mock('@/hooks/useInstalledBackends', () => ({
  useInstalledBackends: () => ({ installedBackends: [], isLoading: false }),
}))
vi.mock('@/components/chat/ChatWindow', () => ({ ChatWindow: () => null }))
vi.mock('@/components/dashboard/ProjectCanvasView', () => ({
  ProjectCanvasView: () => null,
}))
vi.mock('@/components/task-buttons/TaskButtonsMenu', () => ({
  TaskButtonsMenu: () => (
    <div data-testid="task-buttons">{useSettingsTargetServerId()}</div>
  ),
}))
vi.mock('@/components/simple-task/NewTaskBar', () => ({
  NewTaskBar: () => (
    <div data-testid="new-task">{useSettingsTargetServerId()}</div>
  ),
}))

describe('MainWindowContent task bars read the project server preferences', () => {
  beforeEach(() => {
    useChatStore.setState({ activeWorktreeId: null, activeWorktreePath: null })
  })

  it('targets the remote server for a remote project', async () => {
    useProjectsStore.setState({ selectedProjectId: 'srv1:project-1' })
    render(<MainWindowContent />)
    expect((await screen.findByTestId('task-buttons')).textContent).toBe('srv1')
    expect(screen.getByTestId('new-task').textContent).toBe('srv1')
  })

  it('targets the local instance for a local project', async () => {
    useProjectsStore.setState({ selectedProjectId: 'project-2' })
    render(<MainWindowContent />)
    expect((await screen.findByTestId('task-buttons')).textContent).toBe(
      'local'
    )
    expect(screen.getByTestId('new-task').textContent).toBe('local')
  })
})
