import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { callBotRpc } from '@/lib/bot-hosts'
import { updateBot } from '@/lib/bot-catalog'
import { readBotHostState, subscribeToBotChanges } from '@/lib/bot-catalog-snapshot'
import {
  ROOT_PROJECT_GROUP_HEADER_BUCKET,
  type ProjectGroupHeaderDragItem
} from '@/components/sidebar/worktree-list/drag/project-group-header-drop'
import { useFloatingProjectGroupHeaderDrag } from '@/components/sidebar/worktree-list/drag/use-floating-project-group-header-drag'
import type { Bot } from '../../../../shared/bot-types'
import type { BotGroup } from '../../../../shared/bots/bot-group'
import type { BotSidebarEntry } from '../../../../shared/bots/bot-sidebar-entries'
import type { FolderWorkspace } from '../../../../shared/folder-workspaces/folder-workspace-types'
import { botErrorMessage } from './bot-presentation'
import type { BotSidebarEntryDrag } from './BotSidebarEntry'

type Entry = BotSidebarEntry<Bot, BotGroup, FolderWorkspace>

export const UNREAD_DRAG_PARENT_ID = '__unread__'
export const UNREAD_DRAG_BUCKET = `parent:${UNREAD_DRAG_PARENT_ID}`

/** Entry ids whose home is unread and whose host is live (groups live on the local host). */
export function useUnreadBotEntryIds(entries: readonly Entry[]): ReadonlySet<string> {
  const downHostsKey = useSyncExternalStore(
    subscribeToBotChanges,
    () =>
      entries
        .map((entry) =>
          entry.kind === 'bot' && readBotHostState(entry.bot.hostId) !== 'live'
            ? entry.bot.hostId
            : ''
        )
        .join('\n'),
    () => ''
  )
  return useMemo(() => {
    const downHosts = new Set(downHostsKey.split('\n').filter(Boolean))
    const ids = new Set<string>()
    for (const entry of entries) {
      if (entry.home.isUnread && (entry.kind === 'group' || !downHosts.has(entry.bot.hostId))) {
        ids.add(entry.id)
      }
    }
    return ids
  }, [entries, downHostsKey])
}

/** Drag buckets for Manual order; splits unread and read across a divider while mapping drops back to saved slots. */
export function buildBotSidebarDragState(
  entries: readonly Entry[],
  savedEntries: readonly Entry[],
  unreadDividerIndex: number | null
) {
  if (unreadDividerIndex === null) {
    return {
      botIdsByBucket: new Map([[ROOT_PROJECT_GROUP_HEADER_BUCKET, entries.map(({ id }) => id)]]),
      dragItemById: new Map<string, ProjectGroupHeaderDragItem>(
        entries.map((entry) => [
          entry.id,
          {
            parentGroupId: null,
            tabOrder: (entry.kind === 'bot' ? entry.bot : entry.group).sidebarOrder ?? -1
          }
        ])
      ),
      unreadSavedSlots: [] as number[],
      readSavedSlots: [] as number[]
    }
  }
  const visibleIdSet = new Set(entries.map(({ id }) => id))
  const savedSlotById = new Map<string, number>()
  let savedSlot = 0
  for (const entry of savedEntries) {
    if (visibleIdSet.has(entry.id)) {
      savedSlotById.set(entry.id, savedSlot)
      savedSlot += 1
    }
  }
  const unreadEntries = entries.slice(0, unreadDividerIndex)
  const readEntries = entries.slice(unreadDividerIndex)
  const dragItemById = new Map<string, ProjectGroupHeaderDragItem>([
    [UNREAD_DRAG_PARENT_ID, { parentGroupId: null, tabOrder: -1 }]
  ])
  const addBucketItems = (bucketEntries: readonly Entry[], parentGroupId: string | null): void => {
    for (const [bucketIndex, entry] of bucketEntries.entries()) {
      const owner = entry.kind === 'bot' ? entry.bot : entry.group
      dragItemById.set(entry.id, {
        parentGroupId,
        tabOrder: owner.sidebarOrder === undefined ? -1 : bucketIndex
      })
    }
  }
  addBucketItems(unreadEntries, UNREAD_DRAG_PARENT_ID)
  addBucketItems(readEntries, null)
  return {
    botIdsByBucket: new Map([
      [UNREAD_DRAG_BUCKET, unreadEntries.map(({ id }) => id)],
      [ROOT_PROJECT_GROUP_HEADER_BUCKET, readEntries.map(({ id }) => id)]
    ]),
    dragItemById,
    unreadSavedSlots: unreadEntries.map((entry) => savedSlotById.get(entry.id) ?? 0),
    readSavedSlots: readEntries.map((entry) => savedSlotById.get(entry.id) ?? 0)
  }
}

/** Drag state and per-row drag props for Manual order, isolating unread/read across the divider. */
export function useBotSidebarDrag({
  entries,
  savedEntries,
  unreadDividerIndex,
  unreadIds,
  draggable,
  getScrollContainer
}: {
  entries: readonly Entry[]
  savedEntries: readonly Entry[]
  unreadDividerIndex: number | null
  unreadIds: ReadonlySet<string>
  draggable: boolean
  getScrollContainer: () => HTMLElement | null
}) {
  const { botIdsByBucket, dragItemById, unreadSavedSlots, readSavedSlots } = useMemo(
    () => buildBotSidebarDragState(entries, savedEntries, unreadDividerIndex),
    [entries, savedEntries, unreadDividerIndex]
  )
  const commitOrder = useCallback(
    (id: string, bucketTabOrder: number) => {
      const entry = entries.find((candidate) => candidate.id === id)
      // A disconnected server's rows keep their place; a first drop doesn't write to them.
      if (
        !entry ||
        readBotHostState((entry.kind === 'bot' ? entry.bot : entry.group).hostId) !== 'live'
      ) {
        return
      }
      const sidebarOrder =
        unreadDividerIndex === null
          ? bucketTabOrder
          : ((unreadIds.has(id) ? unreadSavedSlots : readSavedSlots)[bucketTabOrder] ??
            bucketTabOrder)
      const saved =
        entry.kind === 'group'
          ? callBotRpc(entry.group, 'bots.groups.reorder', {
              groupId: entry.group.id,
              sidebarOrder
            })
          : updateBot(entry.bot, { sidebarOrder })
      saved.catch((error: unknown) => toast.error(botErrorMessage(error)))
    },
    [entries, unreadDividerIndex, unreadIds, unreadSavedSlots, readSavedSlots]
  )
  const drag = useFloatingProjectGroupHeaderDrag({
    sidebarProjectGroupHeaderIdsByBucket: botIdsByBucket,
    projectGroupById: dragItemById,
    onCommitProjectGroupTabOrder: commitOrder,
    getScrollContainer
  })
  const entryDragFor = (id: string, index: number): BotSidebarEntryDrag | undefined => {
    if (!draggable) {
      return undefined
    }
    const isUnreadRow = unreadDividerIndex !== null && index < unreadDividerIndex
    return {
      index: unreadDividerIndex !== null && !isUnreadRow ? index - unreadDividerIndex : index,
      bucketKey: isUnreadRow ? UNREAD_DRAG_BUCKET : ROOT_PROJECT_GROUP_HEADER_BUCKET,
      dragging: drag.state.draggingGroupId === id,
      settling: drag.state.draggingGroupId !== null,
      offset: drag.state.previewOffsetsById?.get(id) ?? 0,
      onPointerDown: (event) => drag.onHandlePointerDown(event, id)
    }
  }
  return { drag, entryDragFor }
}
