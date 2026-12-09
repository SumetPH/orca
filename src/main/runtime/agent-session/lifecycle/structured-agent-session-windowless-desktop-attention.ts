import type { AgentSessionAttentionEdge } from '../../../../shared/agent-session/view/agent-session-attention'
import { isBotGroupMemberSession } from '../../../../shared/bots/bot-group'
import type { Bot } from '../../../../shared/bot-types'
import { parseExecutionHostId } from '../../../../shared/execution-host/execution-host'
import type { NotificationDispatchRequest } from '../../../../shared/notifications/notification-settings-types'
import {
  readWorkspaceRecord,
  writeWorkspaceRecord,
  type WorkspaceRecordStore
} from '../../workspaces/metadata/workspace-activity-records'
import type { WindowlessDesktopAttentionInput } from './structured-agent-session-mobile-attention'

type UnreadRecord = { isUnread?: boolean; lastActivityAt?: number }
type UnreadStampUpdate = { isUnread: true; lastActivityAt: number }

export type WindowlessDesktopAttentionStore = WorkspaceRecordStore<UnreadRecord, UnreadStampUpdate>

export type WindowlessDesktopAttentionDeps = {
  /** True while a live UI renderer handles desktop banners and unread state itself. */
  hasReadyRenderer: () => boolean
  readStore: () => WindowlessDesktopAttentionStore | null
  readBotForWorkspace: (workspaceId: string) => Pick<Bot, 'id' | 'chatSessionId'> | undefined
  dispatchDesktopNotification: (request: NotificationDispatchRequest) => unknown
  syncUnreadIndicators: () => void
  now?: () => number
}

function isTablessQuietBotBackgroundCompletion(
  edge: AgentSessionAttentionEdge,
  input: Pick<WindowlessDesktopAttentionInput, 'news' | 'sessionId' | 'groupRoom'>,
  bot: Pick<Bot, 'id' | 'chatSessionId'> | undefined
): boolean {
  if (!bot || input.groupRoom !== null || isBotGroupMemberSession(input.sessionId)) {
    return false
  }
  if (edge.type !== 'completion' || edge.completion.awaitingUser === true) {
    return false
  }
  if (input.news.agentState !== 'done') {
    return false
  }
  // Without a Home Chat recorded yet, treat the session as user-facing so unread is never silently lost.
  return Boolean(bot.chatSessionId) && input.sessionId !== bot.chatSessionId
}

/**
 * Fallback for desktop notifications and persisted unread state when no UI renderer is alive
 * (e.g., macOS window closed while Orca stays running in the background across sleep/wake).
 */
export function createWindowlessDesktopAttentionHandler(
  deps: WindowlessDesktopAttentionDeps
): (input: WindowlessDesktopAttentionInput) => void {
  return (input) => {
    if (deps.hasReadyRenderer()) {
      return
    }
    const now = (deps.now ?? Date.now)()
    const store = deps.readStore()
    const bot = deps.readBotForWorkspace(input.scope.workspaceId)
    const shouldMarkUnread = !isTablessQuietBotBackgroundCompletion(input.edge, input, bot)

    if (store && shouldMarkUnread) {
      const hostId = input.scope.executionHostId
      const sshHostId = hostId && parseExecutionHostId(hostId)?.kind === 'ssh' ? hostId : null
      const workspace = { worktreeId: input.tapTarget.worktreeId, sshHostId }
      const current = readWorkspaceRecord(store, workspace)
      if (current) {
        writeWorkspaceRecord(store, workspace, { isUnread: true, lastActivityAt: now })
        deps.syncUnreadIndicators()
      }
    }

    void Promise.resolve(
      deps.dispatchDesktopNotification({
        ...input.request,
        worktreeId: input.tapTarget.worktreeId,
        paneKey: input.tapTarget.paneKey,
        notificationId: input.attentionKey,
        attentionKey: input.attentionKey,
        ...(input.structuredOrigin ? { structuredOrigin: input.structuredOrigin } : {}),
        // Host already handled mobile push in createStructuredAttentionMobileDelivery.
        mobileDeliveredByHost: true,
        isActiveWorktree: false
      })
    ).catch((error) => {
      console.warn('[structured-session-attention] windowless desktop notification failed:', error)
    })
  }
}
