import { describe, expect, it } from 'vitest'
import { resolveRightPanelWorktreeId, withPinnedTasksTab } from './right-panel'

const base = {
  sessionChatModalOpen: false,
  sessionChatModalWorktreeId: null,
  activeWorktreeId: null,
  selectedWorktreeId: null,
}

describe('resolveRightPanelWorktreeId', () => {
  it('prefers the open session, then active, then selected, then none', () => {
    expect(
      resolveRightPanelWorktreeId({
        ...base,
        sessionChatModalOpen: true,
        sessionChatModalWorktreeId: 'wt-session',
        activeWorktreeId: 'wt-active',
        selectedWorktreeId: 'wt-sel',
      })
    ).toBe('wt-session')
    expect(
      resolveRightPanelWorktreeId({
        ...base,
        activeWorktreeId: 'wt-active',
        selectedWorktreeId: 'wt-sel',
      })
    ).toBe('wt-active')
    expect(
      resolveRightPanelWorktreeId({ ...base, selectedWorktreeId: 'wt-sel' })
    ).toBe('wt-sel')
    expect(resolveRightPanelWorktreeId(base)).toBeNull()
  })
})

describe('withPinnedTasksTab', () => {
  it('pins tasks first when task buttons exist', () => {
    expect(withPinnedTasksTab(['files'], true)).toEqual(['tasks', 'files'])
    expect(withPinnedTasksTab(['files', 'tasks', 'terminal'], true)).toEqual([
      'tasks',
      'files',
      'terminal',
    ])
  })

  it('keeps the open tabs unchanged without task buttons', () => {
    expect(withPinnedTasksTab(['files'], false)).toEqual(['files'])
    expect(withPinnedTasksTab(['files', 'tasks'], false)).toEqual([
      'files',
      'tasks',
    ])
  })
})
