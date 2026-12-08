import { describe, expect, it } from 'vitest'
import {
  arrangeBotSidebarEntries,
  DEFAULT_BOT_SIDEBAR_VIEW,
  getBotSidebarUnreadDividerIndex,
  normalizeBotSidebarView,
  type BotSidebarEntryActivity
} from './bot-sidebar-view'
import {
  botSidebarHostOptions,
  filterBotSidebarEntriesByHost,
  shouldShowBotHostFilter
} from './bot-sidebar-host-filter'
import { BotSidebarViewParam } from '../rpc-contract/client-ui/client-ui-bot-params'
import type { ExecutionHostId } from '../execution-host/execution-host'

type Entry =
  | { kind: 'bot'; id: string; bot: { name: string; paused: boolean; hostId: ExecutionHostId } }
  | { kind: 'group'; id: string; group: { name: string; hostId: ExecutionHostId } }

const bot = (id: string, hostId: ExecutionHostId, paused = false): Entry => ({
  kind: 'bot',
  id,
  bot: { name: id, paused, hostId }
})
const group = (id: string, hostId: ExecutionHostId): Entry => ({
  kind: 'group',
  id,
  group: { name: id, hostId }
})
const ids = (entries: readonly Entry[]): string[] => entries.map((entry) => entry.id)

describe('Bots host filter', () => {
  // g16 is paired but offline: its rows keep their host id, so the filter treats them like any other.
  const entries = [
    bot('mac-bot', 'local'),
    bot('g16-bot', 'runtime:g16'),
    group('g16-room', 'runtime:g16'),
    bot('win-bot', 'runtime:win')
  ]

  it('lists only the picked computers, an offline server included', () => {
    expect(ids(filterBotSidebarEntriesByHost(entries, null))).toEqual(ids(entries))
    expect(ids(filterBotSidebarEntriesByHost(entries, ['runtime:g16']))).toEqual([
      'g16-bot',
      'g16-room'
    ])
    expect(ids(filterBotSidebarEntriesByHost(entries, ['local', 'runtime:win']))).toEqual([
      'mac-bot',
      'win-bot'
    ])
  })

  it('Hosts lists only computers that run a bot, and shows from two of them', () => {
    const hosts = [
      { id: 'local' as const },
      { id: 'runtime:g16' as const },
      { id: 'runtime:idle' as const },
      { id: 'runtime:merged' as const, aliasHostIds: ['runtime:win' as const] }
    ]
    const listed = botSidebarHostOptions(hosts, entries).map((host) => host.id)
    expect(listed).toEqual(['local', 'runtime:g16', 'runtime:merged'])
    expect(botSidebarHostOptions(hosts, [bot('a', 'local')]).length).toBe(1)
    expect(shouldShowBotHostFilter(1, null)).toBe(false)
    expect(shouldShowBotHostFilter(2, null)).toBe(true)
    // While it filters it stays, so it can be undone.
    expect(shouldShowBotHostFilter(1, ['local'])).toBe(true)
  })
})

describe('Bot options saved and relayed values', () => {
  it('reads a value saved before Hide sleeping bots, and junk, as defaults', () => {
    const old = { sortBy: 'recent', hidePausedBots: true, hideSleepingWorkers: false }
    expect(normalizeBotSidebarView(old)).toEqual({
      ...old,
      hideSleepingBots: false,
      hideSharedBots: false
    })
    expect(normalizeBotSidebarView({ sortBy: 'future', hideSleepingBots: 'yes' })).toEqual(
      DEFAULT_BOT_SIDEBAR_VIEW
    )
    expect(normalizeBotSidebarView(undefined)).toEqual(DEFAULT_BOT_SIDEBAR_VIEW)
    // A client from before the field still writes its options.
    expect(BotSidebarViewParam.safeParse(old).success).toBe(true)
  })

  it('Hide sleeping bots drops asleep bots only, and an old value hides none', () => {
    const entries = [
      bot('asleep', 'local'),
      bot('working', 'local'),
      group('asleep-room', 'local'),
      bot('paused', 'local', true)
    ]
    const asleep = new Set(['asleep', 'asleep-room', 'paused'])
    const activityOf = (entry: Entry): BotSidebarEntryActivity => ({
      asleep: asleep.has(entry.id),
      signal: null,
      activityAt: 0
    })
    // What the phone does with a host's relayed view from before the field.
    const old = normalizeBotSidebarView({ sortBy: 'manual', hidePausedBots: false })
    expect(ids(arrangeBotSidebarEntries(entries, old, activityOf))).toEqual(ids(entries))
    const hiding = { ...DEFAULT_BOT_SIDEBAR_VIEW, hideSleepingBots: true }
    expect(ids(arrangeBotSidebarEntries(entries, hiding, activityOf))).toEqual([
      'working',
      'asleep-room'
    ])
  })

  it('Agent Activity ranks Needs you, unread, working, then idle; Recent floats unread above recency', () => {
    const entries = [
      bot('idle', 'local'),
      bot('working', 'local'),
      group('unread-room', 'local'),
      bot('needs-you', 'local')
    ]
    const facts: Record<string, Omit<BotSidebarEntryActivity, 'asleep'>> = {
      idle: { signal: null, activityAt: 4 },
      working: { signal: 'working', activityAt: 3 },
      'unread-room': { signal: 'unread', activityAt: 2 },
      'needs-you': { signal: 'attention', activityAt: 1 }
    }
    const activityOf = (entry: Entry): BotSidebarEntryActivity => ({
      asleep: false,
      ...facts[entry.id]!
    })
    const smart = { ...DEFAULT_BOT_SIDEBAR_VIEW, sortBy: 'smart' as const }
    expect(ids(arrangeBotSidebarEntries(entries, smart, activityOf))).toEqual([
      'needs-you',
      'unread-room',
      'working',
      'idle'
    ])
    const recent = { ...DEFAULT_BOT_SIDEBAR_VIEW, sortBy: 'recent' as const }
    expect(ids(arrangeBotSidebarEntries(entries, recent, activityOf))).toEqual([
      'unread-room',
      'idle',
      'working',
      'needs-you'
    ])
  })

  it('Manual, Recent, and Name float unread bots above a divider; Agent Activity does not', () => {
    const entries = [
      bot('charlie', 'local'),
      bot('bravo', 'local'),
      group('delta-room', 'local'),
      bot('alpha', 'local')
    ]
    const unreadSet = new Set(['delta-room', 'alpha'])
    const activityAt: Record<string, number> = {
      charlie: 40,
      bravo: 30,
      'delta-room': 10,
      alpha: 20
    }
    const activityOf = (entry: Entry): BotSidebarEntryActivity => ({
      asleep: false,
      unread: unreadSet.has(entry.id),
      signal: entry.id === 'bravo' ? 'attention' : unreadSet.has(entry.id) ? 'unread' : null,
      activityAt: activityAt[entry.id]!
    })
    const isUnread = (entry: Entry) => unreadSet.has(entry.id)

    // Manual preserves saved order within unread and read groups.
    const manualArranged = arrangeBotSidebarEntries(
      entries,
      { ...DEFAULT_BOT_SIDEBAR_VIEW, sortBy: 'manual' },
      activityOf
    )
    expect(ids(manualArranged)).toEqual(['delta-room', 'alpha', 'charlie', 'bravo'])
    expect(getBotSidebarUnreadDividerIndex(manualArranged, 'manual', isUnread)).toBe(2)

    // Name sorts A-Z within unread and read groups.
    const nameArranged = arrangeBotSidebarEntries(
      entries,
      { ...DEFAULT_BOT_SIDEBAR_VIEW, sortBy: 'name' },
      activityOf
    )
    expect(ids(nameArranged)).toEqual(['alpha', 'delta-room', 'bravo', 'charlie'])
    expect(getBotSidebarUnreadDividerIndex(nameArranged, 'name', isUnread)).toBe(2)

    // Recent sorts by recency within unread and read groups.
    const recentArranged = arrangeBotSidebarEntries(
      entries,
      { ...DEFAULT_BOT_SIDEBAR_VIEW, sortBy: 'recent' },
      activityOf
    )
    expect(ids(recentArranged)).toEqual(['alpha', 'delta-room', 'charlie', 'bravo'])
    expect(getBotSidebarUnreadDividerIndex(recentArranged, 'recent', isUnread)).toBe(2)

    // Agent Activity never uses the unread divider.
    const smartArranged = arrangeBotSidebarEntries(
      entries,
      { ...DEFAULT_BOT_SIDEBAR_VIEW, sortBy: 'smart' },
      activityOf
    )
    expect(ids(smartArranged)).toEqual(['bravo', 'alpha', 'delta-room', 'charlie'])
    expect(getBotSidebarUnreadDividerIndex(smartArranged, 'smart', isUnread)).toBeNull()

    // Divider disappears when all rows are unread or none are unread.
    expect(getBotSidebarUnreadDividerIndex(entries, 'manual', () => true)).toBeNull()
    expect(getBotSidebarUnreadDividerIndex(entries, 'manual', () => false)).toBeNull()
  })
})
