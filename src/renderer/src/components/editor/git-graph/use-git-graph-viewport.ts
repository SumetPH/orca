import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { measureVirtualRowRetainingHiddenSize } from '@/lib/list-interaction/virtualized-hidden-row-measurement'

const GIT_GRAPH_ROW_HEIGHT = 24
export const GIT_GRAPH_HEADER_HEIGHT = 28
const OVERSCAN = 12

export function useGitGraphViewport(
  rowIds: readonly string[],
  getInitialOffset: () => number,
  onOffsetChange: (offset: number) => void
) {
  const scroll = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const getItemKey = useCallback((index: number) => rowIds[index]!, [rowIds])
  const virtualizer = useVirtualizer({
    count: rowIds.length,
    getScrollElement: () => scroll.current,
    getItemKey,
    estimateSize: () => GIT_GRAPH_ROW_HEIGHT,
    measureElement: measureVirtualRowRetainingHiddenSize,
    initialOffset: getInitialOffset,
    paddingStart: GIT_GRAPH_HEADER_HEIGHT,
    scrollPaddingStart: GIT_GRAPH_HEADER_HEIGHT,
    overscan: OVERSCAN
  })

  useLayoutEffect(() => {
    const element = scroll.current
    if (!element) {
      return
    }
    const measureWidth = () => setWidth(element.clientWidth)
    measureWidth()
    const observer = new ResizeObserver(measureWidth)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const items = virtualizer.getVirtualItems()
  return {
    scroll,
    width,
    items,
    lastVisible: virtualizer.range?.endIndex ?? -1,
    paddingTop: (items[0]?.start ?? GIT_GRAPH_HEADER_HEIGHT) - GIT_GRAPH_HEADER_HEIGHT,
    paddingBottom: virtualizer.getTotalSize() - (items.at(-1)?.end ?? GIT_GRAPH_HEADER_HEIGHT),
    measureRow: virtualizer.measureElement,
    onScroll: (event: React.UIEvent<HTMLDivElement>) =>
      onOffsetChange(event.currentTarget.scrollTop),
    reveal: virtualizer.scrollToIndex
  }
}
