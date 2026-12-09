import { app } from 'electron'
import type { NotificationSettings } from '../../shared/notifications/notification-settings-types'
import type { RuntimeStore } from '../runtime/construction/runtime-store-contract'
import { countUnreadWorkspaces } from '../runtime/workspaces/metadata/unread-workspace-count'
import { setTrayUnreadCount } from '../tray/system-tray'

let unreadCount = 0

function applyDockBadge(): void {
  if (process.platform !== 'darwin') {
    return
  }

  const label = unreadCount === 0 ? '' : unreadCount > 99 ? '99+' : String(unreadCount)
  app.dock?.setBadge(label)
}

export function setUnreadDockBadgeCount(count: number): void {
  if (process.platform !== 'darwin') {
    return
  }

  unreadCount = Number.isFinite(count) ? Math.max(0, Math.trunc(count)) : 0

  applyDockBadge()
}

type UnreadIndicatorStore = Pick<
  RuntimeStore,
  | 'getRepos'
  | 'getProjectGroups'
  | 'getFolderWorkspaces'
  | 'getSshTargets'
  | 'getProjectHostSetups'
  | 'getAllWorktreeMeta'
  | 'getAllWorktreeMetaForHost'
> & {
  getSettings: () => { notifications?: NotificationSettings }
}

/** Syncs both the macOS menu bar badge and (when enabled) the Dock badge from persisted store unread state. */
export function syncUnreadIndicatorsFromStore(store: UnreadIndicatorStore | null): void {
  const count = countUnreadWorkspaces(store)
  setTrayUnreadCount(count)
  if (store?.getSettings().notifications?.dockUnreadBadge === true) {
    setUnreadDockBadgeCount(count)
  } else {
    setUnreadDockBadgeCount(0)
  }
}
