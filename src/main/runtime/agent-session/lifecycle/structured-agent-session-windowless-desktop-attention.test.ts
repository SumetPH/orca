import { describe, expect, it, vi } from 'vitest'
import type { AgentSessionAttentionEdge } from '../../../../shared/agent-session/view/agent-session-attention'
import { folderWorkspaceKey } from '../../../../shared/workspace/identity/workspace-scope'
import { getDefaultNotificationSettings } from '../../../../shared/notifications/notification-settings-defaults'
import { createStructuredAttentionMobileDelivery } from './structured-agent-session-mobile-attention'
import {
  createWindowlessDesktopAttentionHandler,
  type WindowlessDesktopAttentionStore
} from './structured-agent-session-windowless-desktop-attention'

function makeCompletionEdge(
  overrides: Partial<Extract<AgentSessionAttentionEdge, { type: 'completion' }>['completion']> = {}
): AgentSessionAttentionEdge {
  return {
    type: 'completion',
    completion: {
      sessionId: 'home-session-1',
      turnId: 'turn-1',
      outcome: 'success',
      completedAt: 1000,
      journalCursor: { epoch: 'epoch-1', sequence: 5 },
      scope: {
        workspaceId: folderWorkspaceKey('bot-folder-1'),
        executionHostId: 'local',
        wslDistro: null,
        workspaceKind: 'folder'
      },
      ...overrides
    }
  }
}

function makeFolderStore(initialUnread = false) {
  const folder = { id: 'bot-folder-1', isUnread: initialUnread, lastActivityAt: 0 }
  const updateFolderWorkspace = vi.fn(
    (id: string, updates: { isUnread: true; lastActivityAt: number }) => {
      if (id === folder.id) {
        folder.isUnread = updates.isUnread
        folder.lastActivityAt = updates.lastActivityAt
      }
    }
  )
  const store: WindowlessDesktopAttentionStore = {
    getWorktreeMeta: () => undefined,
    setWorktreeMeta: vi.fn(),
    getRepos: () => [],
    getFolderWorkspace: (id) => (id === folder.id ? folder : undefined),
    updateFolderWorkspace
  }
  return { folder, store, updateFolderWorkspace }
}

describe('createWindowlessDesktopAttentionHandler', () => {
  it('marks bot home unread, syncs indicators, and dispatches desktop notification when no renderer is ready', () => {
    const { folder, store, updateFolderWorkspace } = makeFolderStore(false)
    const dispatchDesktopNotification = vi.fn().mockResolvedValue({ delivered: true })
    const syncUnreadIndicators = vi.fn()
    const dispatchMobile = vi.fn()

    const delivery = createStructuredAttentionMobileDelivery({
      readNotificationSettings: () => getDefaultNotificationSettings(),
      readWorkspaceLabels: () => ({ worktreeLabel: 'Daily Bot' }),
      isMuted: () => false,
      readOrchestration: () => undefined,
      dispatch: dispatchMobile,
      deliverWindowlessDesktop: createWindowlessDesktopAttentionHandler({
        hasReadyRenderer: () => false,
        readStore: () => store,
        readBotForWorkspace: () => ({ id: 'bot-1', chatSessionId: 'home-session-1' }),
        dispatchDesktopNotification,
        syncUnreadIndicators,
        now: () => 5000
      }),
      reconcile: vi.fn(),
      now: () => 5000
    })

    delivery.deliver(makeCompletionEdge(), undefined)

    expect(dispatchMobile).toHaveBeenCalledTimes(1)
    expect(updateFolderWorkspace).toHaveBeenCalledWith('bot-folder-1', {
      isUnread: true,
      lastActivityAt: 5000
    })
    expect(folder.isUnread).toBe(true)
    expect(syncUnreadIndicators).toHaveBeenCalledTimes(1)
    expect(dispatchDesktopNotification).toHaveBeenCalledTimes(1)
    expect(dispatchDesktopNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'agent-task-complete',
        surface: 'agent-session',
        worktreeId: folderWorkspaceKey('bot-folder-1'),
        mobileDeliveredByHost: true,
        isActiveWorktree: false
      })
    )
  })

  it('is a no-op when a ready desktop renderer is open', () => {
    const { folder, store, updateFolderWorkspace } = makeFolderStore(false)
    const dispatchDesktopNotification = vi.fn()
    const syncUnreadIndicators = vi.fn()

    const delivery = createStructuredAttentionMobileDelivery({
      readNotificationSettings: () => getDefaultNotificationSettings(),
      readWorkspaceLabels: () => ({ worktreeLabel: 'Daily Bot' }),
      isMuted: () => false,
      readOrchestration: () => undefined,
      dispatch: vi.fn(),
      deliverWindowlessDesktop: createWindowlessDesktopAttentionHandler({
        hasReadyRenderer: () => true,
        readStore: () => store,
        readBotForWorkspace: () => ({ id: 'bot-1', chatSessionId: 'home-session-1' }),
        dispatchDesktopNotification,
        syncUnreadIndicators
      }),
      reconcile: vi.fn()
    })

    delivery.deliver(makeCompletionEdge(), undefined)

    expect(updateFolderWorkspace).not.toHaveBeenCalled()
    expect(folder.isUnread).toBe(false)
    expect(syncUnreadIndicators).not.toHaveBeenCalled()
    expect(dispatchDesktopNotification).not.toHaveBeenCalled()
  })

  it('dispatches desktop notification without marking unread for a tabless quiet background bot run', () => {
    const { folder, store, updateFolderWorkspace } = makeFolderStore(false)
    const dispatchDesktopNotification = vi.fn().mockResolvedValue({ delivered: true })
    const syncUnreadIndicators = vi.fn()

    const delivery = createStructuredAttentionMobileDelivery({
      readNotificationSettings: () => getDefaultNotificationSettings(),
      readWorkspaceLabels: () => ({ worktreeLabel: 'Daily Bot' }),
      isMuted: () => false,
      readOrchestration: () => undefined,
      dispatch: vi.fn(),
      deliverWindowlessDesktop: createWindowlessDesktopAttentionHandler({
        hasReadyRenderer: () => false,
        readStore: () => store,
        readBotForWorkspace: () => ({ id: 'bot-1', chatSessionId: 'home-session-1' }),
        dispatchDesktopNotification,
        syncUnreadIndicators
      }),
      reconcile: vi.fn()
    })

    delivery.deliver(makeCompletionEdge({ sessionId: 'run-session-99' }), undefined)

    expect(updateFolderWorkspace).not.toHaveBeenCalled()
    expect(folder.isUnread).toBe(false)
    expect(syncUnreadIndicators).not.toHaveBeenCalled()
    expect(dispatchDesktopNotification).toHaveBeenCalledTimes(1)
  })

  it('skips both unread and desktop notification when muted', () => {
    const { store, updateFolderWorkspace } = makeFolderStore(false)
    const dispatchDesktopNotification = vi.fn()
    const syncUnreadIndicators = vi.fn()

    const delivery = createStructuredAttentionMobileDelivery({
      readNotificationSettings: () => getDefaultNotificationSettings(),
      readWorkspaceLabels: () => ({ worktreeLabel: 'Daily Bot' }),
      isMuted: () => true,
      readOrchestration: () => undefined,
      dispatch: vi.fn(),
      deliverWindowlessDesktop: createWindowlessDesktopAttentionHandler({
        hasReadyRenderer: () => false,
        readStore: () => store,
        readBotForWorkspace: () => ({ id: 'bot-1', chatSessionId: 'home-session-1' }),
        dispatchDesktopNotification,
        syncUnreadIndicators
      }),
      reconcile: vi.fn()
    })

    delivery.deliver(makeCompletionEdge(), undefined)

    expect(updateFolderWorkspace).not.toHaveBeenCalled()
    expect(syncUnreadIndicators).not.toHaveBeenCalled()
    expect(dispatchDesktopNotification).not.toHaveBeenCalled()
  })
})
