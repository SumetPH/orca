import type { AutomationListSort } from './automation-list-view'

const STORAGE_KEY = 'orca.automations.list-sort.v1'

export function loadAutomationListSort(): AutomationListSort | null {
  try {
    const [field, direction, extra] = localStorage.getItem(STORAGE_KEY)?.split(':') ?? []
    if (
      extra === undefined &&
      (field === 'name' || field === 'nextRun' || field === 'lastRun') &&
      (direction === 'asc' || direction === 'desc')
    ) {
      return { field, direction }
    }
  } catch {
    // Storage can be unavailable in some browser contexts.
  }
  return null
}

export function saveAutomationListSort(sort: AutomationListSort | null): void {
  try {
    if (sort) {
      localStorage.setItem(STORAGE_KEY, `${sort.field}:${sort.direction}`)
    } else {
      localStorage.removeItem(STORAGE_KEY)
    }
  } catch {
    // Keep the list usable when storage is unavailable or full.
  }
}
