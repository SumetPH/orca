import { getGitGraphViewport, setGitGraphViewport } from './git-graph-tab-controllers'
import { useGitCommitActionsSupport } from '@/runtime/source-control/git/git-commit-actions-capability'
import {
  GitGraphCommitActionControls,
  GitGraphCommitConfirmStrip
} from './git-graph-commit-action-controls'
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { useSidebarResize } from '@/hooks/useSidebarResize'
import { FileDiff, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { ContextMenu, ContextMenuTrigger } from '@/components/ui/context-menu'
import { GitHistoryCommitContextMenu } from '@/components/right-sidebar/source-control/sync/git-history-commit-context-menu'
import { GitHistoryGraphSvg } from '@/components/right-sidebar/source-control/sync/git-history-graph-svg'
import { useGitHistoryCommitActions } from '@/components/right-sidebar/source-control/sync/use-git-history-commit-actions'
import { formatGitGraphTimestamp } from '@/components/right-sidebar/source-control/sync/git-history-format'
import { GitGraphModel } from './git-graph-model'
import { GIT_GRAPH_HEADER_HEIGHT, useGitGraphViewport } from './use-git-graph-viewport'
import { useGitGraphHistory, gitGraphFilterSupported } from './use-git-graph-history'
import { GitGraphFilter } from './git-graph-filter'
import { loadMoreInView } from './git-graph-viewport-paging'
import { GitGraphDetails } from './git-graph-details'
import { GitGraphRefs, useGitGraphWorkspaces } from './git-graph-ref-menu'
import { cn } from '@/lib/class-names'
import { useAppStore } from '@/store'
import { editorTabWorkspace } from '@/store/slices/editor/tabs/workspace-editor-files'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'

const sameGroup = () => undefined
// About 200px of rows, so scrolling fetches before the end shows.
const PAGE_AHEAD_ROWS = 8
const MAX_GRAPH_WIDTH_RATIO = 0.2

export function GitGraphTab({ worktreeId, tabId }: { worktreeId: string; tabId: string }) {
  const t = useTranslate()
  // A folder workspace can show a child worktree's graph; its diffs belong next to it.
  const placementWorkspaceId = useAppStore((state) =>
    editorTabWorkspace(state.unifiedTabsByWorktree, tabId)
  )
  const intlLocale = useIntlLocale()
  const history = useGitGraphHistory(worktreeId)
  const { result, scope, selectedId, revealId, controller, loading } = history
  const commitActionSupport = useGitCommitActionsSupport(
    scope?.target ?? null,
    scope?.route.executionHostId ?? undefined
  )
  const workspaces = useGitGraphWorkspaces(scope)
  const [model] = useState(() => new GitGraphModel())
  const {
    rows,
    maxWidth: maxGraphWidth,
    selected,
    revealIndex
  } = model.update(result, selectedId, revealId)
  const [graphWidth, setGraphWidth] = useState(controller.graphWidth)
  const [draftGraphWidth, setDraftGraphWidth] = useState(graphWidth)
  const commitGraphWidth = useCallback(
    (width: number) => {
      setGitGraphViewport(controller, 'graphWidth', width)
      setGraphWidth(width)
    },
    [controller]
  )
  const { containerRef: graphHeader, onResizeStart } = useSidebarResize<HTMLDivElement>({
    isOpen: true,
    width: graphWidth,
    minWidth: 44,
    maxWidth: maxGraphWidth,
    deltaSign: 1,
    setWidth: commitGraphWidth,
    onDraftWidthChange: setDraftGraphWidth
  })
  const rowIds = useMemo(() => rows.map((row) => row.historyItem.id), [rows])
  const getScrollOffset = useCallback(
    () => getGitGraphViewport(controller, 'scrollOffset'),
    [controller]
  )
  const saveScrollOffset = useCallback(
    (offset: number) => setGitGraphViewport(controller, 'scrollOffset', offset),
    [controller]
  )
  const {
    scroll: scrollRef,
    width: viewportWidth,
    items: virtualRows,
    lastVisible: lastVisibleIndex,
    paddingTop,
    paddingBottom,
    measureRow,
    onScroll,
    reveal: revealRow
  } = useGitGraphViewport(rowIds, getScrollOffset, saveScrollOffset)
  const columns = `min(${draftGraphWidth}px, ${MAX_GRAPH_WIDTH_RATIO * 100}%) minmax(0, 1fr) min(15%, 120px) min(35%, 192px)`
  const endInView = lastVisibleIndex >= 0 && lastVisibleIndex >= rows.length - 1 - PAGE_AHEAD_ROWS
  useEffect(() => {
    // Viewport demand, not scroll events: page whenever the end of loaded rows is in view.
    if (endInView) {
      loadMoreInView(controller, result)
    }
  }, [endInView, result, loading, controller])
  useLayoutEffect(() => {
    if (revealIndex !== undefined) {
      revealRow(revealIndex)
      controller.clearReveal()
    }
  }, [revealIndex, revealRow, controller])
  // Switching to another tab unmounts this view; only closing Git Graph cancels a pending Open diff.
  const isGraphOpen = useCallback(
    () =>
      useAppStore
        .getState()
        .openFiles.some((file) => file.worktreeId === worktreeId && file.mode === 'git-graph'),
    [worktreeId]
  )
  const actions = useGitHistoryCommitActions({
    activeWorktreeId: worktreeId,
    worktreePath: scope?.worktree.path ?? null,
    activeRepoTarget: scope?.target ?? null,
    ownerConnectionId: scope?.connectionId,
    resolveSplitTargetGroupId: sameGroup,
    isSurfaceOpen: isGraphOpen,
    placementWorkspaceId
  })
  return (
    <div className="@container flex h-full min-h-0 w-full min-w-0 flex-col bg-background text-foreground">
      <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-border px-3">
        <GitGraphFilter
          worktreeId={worktreeId}
          executionHostId={history.controller.executionHostId}
          filter={history.filter}
          supported={gitGraphFilterSupported(result)}
          onChange={history.changeFilter}
        />
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t('gitGraph.refresh', 'Refresh commits')}
              onClick={() => void history.refresh()}
            >
              <RefreshCw className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t('gitGraph.refresh', 'Refresh commits')}</TooltipContent>
        </Tooltip>
      </div>
      {history.error && (
        <div className="shrink-0 px-3 py-2 text-xs text-destructive">{history.error}</div>
      )}
      <div className="grid min-h-0 min-w-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_fit-content(40%)] @2xl:grid-cols-[minmax(0,1fr)_min(33.333%,20rem)] @2xl:grid-rows-[minmax(0,1fr)]">
        <div
          ref={scrollRef}
          className="col-start-1 row-start-1 min-h-0 min-w-0 overflow-x-hidden overflow-y-auto [overflow-anchor:none] scrollbar-sleek"
          style={{ scrollPaddingTop: GIT_GRAPH_HEADER_HEIGHT }}
          onScroll={onScroll}
        >
          <div className="grid w-full" style={{ gridTemplateColumns: columns }}>
            <div
              className="sticky top-0 z-10 col-span-full grid grid-cols-subgrid items-center border-b border-border bg-background px-3 text-2xs text-muted-foreground"
              style={{ height: GIT_GRAPH_HEADER_HEIGHT }}
            >
              <div ref={graphHeader} className="relative flex h-full items-center">
                <span>{t('gitGraph.graph', 'Graph')}</span>
                <div
                  role="separator"
                  tabIndex={0}
                  aria-orientation="vertical"
                  aria-label={t('gitGraph.resizeColumn', 'Resize graph column')}
                  aria-valuemin={44}
                  aria-valuemax={maxGraphWidth}
                  aria-valuenow={draftGraphWidth}
                  className="absolute inset-y-0 right-0 w-2 cursor-col-resize hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  onMouseDown={onResizeStart}
                  onDoubleClick={() => commitGraphWidth(132)}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                      event.preventDefault()
                      commitGraphWidth(
                        Math.max(
                          44,
                          Math.min(
                            maxGraphWidth,
                            graphWidth + (event.key === 'ArrowLeft' ? -11 : 11)
                          )
                        )
                      )
                    } else if (event.key === 'Home') {
                      event.preventDefault()
                      commitGraphWidth(132)
                    } else if (event.key === 'End') {
                      event.preventDefault()
                      commitGraphWidth(maxGraphWidth)
                    }
                  }}
                />
              </div>
              <span className="truncate">{t('gitGraph.message', 'Message')}</span>
              <span className="truncate">{t('gitGraph.author', 'Author')}</span>
              <span className="truncate">{t('gitGraph.date', 'Date')}</span>
            </div>
            <div aria-hidden="true" className="col-span-full" style={{ height: paddingTop }} />
            {virtualRows.map(({ index }) => {
              const viewModel = rows[index]!
              const item = viewModel.historyItem
              return (
                <ContextMenu key={item.id}>
                  <ContextMenuTrigger asChild>
                    <div
                      className={cn(
                        'col-span-full grid min-h-6 grid-cols-subgrid items-start px-3 text-xs leading-4 hover:bg-accent',
                        selected?.id === item.id && 'bg-accent'
                      )}
                      ref={measureRow}
                      data-index={index}
                      data-current={selected?.id === item.id}
                      onClick={() => controller.select(item.id)}
                    >
                      <div className="relative min-w-0 self-stretch overflow-hidden">
                        <GitHistoryGraphSvg
                          viewModel={viewModel}
                          visibleWidth={Math.min(
                            draftGraphWidth,
                            viewportWidth * MAX_GRAPH_WIDTH_RATIO
                          )}
                          extendToRowBottom
                        />
                      </div>
                      <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 py-1 pr-2">
                        {!!item.references?.length && (
                          <GitGraphRefs
                            controller={controller.actions}
                            support={commitActionSupport}
                            onCheckout={(ref) => controller.actions.requestBranch(item, ref)}
                            workspaces={workspaces}
                            references={item.references}
                            onSwitch={controller.switchToWorkspace}
                            currentRefId={result?.currentRef?.id}
                          />
                        )}
                        <button
                          className="min-w-0 flex-[1_1_6rem] truncate text-left"
                          title={item.message}
                          onClick={() => controller.select(item.id)}
                          onDoubleClick={() => void actions.openHistoryCommitDiff(item)}
                        >
                          {item.subject}
                        </button>
                      </div>
                      <span className="truncate py-1 pr-2 text-muted-foreground">
                        {item.author}
                      </span>
                      <span className="min-w-0 py-1 text-2xs leading-4 wrap-anywhere text-muted-foreground">
                        {formatGitGraphTimestamp(item.timestamp, intlLocale)}
                      </span>
                    </div>
                  </ContextMenuTrigger>
                  <GitHistoryCommitContextMenu item={item} onAction={actions.handleCommitAction}>
                    <GitGraphCommitActionControls
                      item={item}
                      controller={controller.actions}
                      support={commitActionSupport}
                      menu
                    />
                  </GitHistoryCommitContextMenu>
                </ContextMenu>
              )
            })}
            <div aria-hidden="true" className="col-span-full" style={{ height: paddingBottom }} />
          </div>
          {result?.hasMore && (
            <Button
              className="m-2"
              variant="ghost"
              size="sm"
              disabled={history.loading}
              onClick={() => void history.loadMore()}
            >
              {t('gitGraph.loadMore', 'Load more')}
            </Button>
          )}
          {result && !result.items.length && (
            <div className="p-4 text-xs text-muted-foreground">
              {t('gitGraph.noCommits', 'No commits yet')}
            </div>
          )}
        </div>
        <aside className="col-start-1 row-start-2 min-h-0 min-w-0 overflow-x-hidden overflow-y-auto border-t border-border scrollbar-sleek @2xl:col-start-2 @2xl:row-start-1 @2xl:border-t-0 @2xl:border-l">
          <GitGraphCommitConfirmStrip controller={controller.actions} />
          {selected && (
            <GitGraphDetails
              key={selected.id}
              item={selected}
              commitActions={
                <GitGraphCommitActionControls
                  item={selected}
                  controller={controller.actions}
                  support={commitActionSupport}
                  leading={
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => void actions.openHistoryCommitDiff(selected)}
                    >
                      <FileDiff className="size-3.5" />
                      {t('gitGraph.openDiff', 'Open diff')}
                    </Button>
                  }
                />
              }
              actions={actions}
              onParent={(id) => void history.reveal(id)}
            />
          )}
        </aside>
      </div>
    </div>
  )
}
