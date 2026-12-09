import React from 'react'
import type { AutomationHostCatalogEntry } from '../hosts/automation-host-catalog-types'
import type { AutomationListArrowKey } from './automation-list-keyboard-navigation'
import { clampAutomationListSearchQueryInput } from './automation-list-search-query'
import type { AutomationListFilter, AutomationListSort } from './automation-list-view'
import { AutomationListSearchField } from './AutomationListSearchField'
import { AutomationListFilterMenu } from './AutomationListFilterMenu'
import { AutomationListSortMenu } from './AutomationListSortMenu'

type AutomationListToolbarProps = {
  listSearchQuery: string
  isListSearchQueryTooLarge: boolean
  onListSearchQueryChange: (query: string) => void
  onSearchArrowNavigate: (key: AutomationListArrowKey) => void
  onSearchEnter: () => void
  onSearchBlur: () => void
  listFilter: AutomationListFilter
  onListFilterChange: (filter: AutomationListFilter) => void
  hostEntries: readonly AutomationHostCatalogEntry[]
  listSort: AutomationListSort | null
  onListSortChange: (sort: AutomationListSort | null) => void
}

export function AutomationListToolbar({
  listSearchQuery,
  isListSearchQueryTooLarge,
  onListSearchQueryChange,
  onSearchArrowNavigate,
  onSearchEnter,
  onSearchBlur,
  listFilter,
  onListFilterChange,
  hostEntries,
  listSort,
  onListSortChange
}: AutomationListToolbarProps): React.JSX.Element {
  return (
    <>
      <AutomationListFilterMenu
        filter={listFilter}
        onChange={onListFilterChange}
        hostEntries={hostEntries}
      />
      <AutomationListSortMenu sort={listSort} onChange={onListSortChange} />
      <AutomationListSearchField
        query={listSearchQuery}
        isTooLarge={isListSearchQueryTooLarge}
        onQueryChange={(query) =>
          onListSearchQueryChange(clampAutomationListSearchQueryInput(query))
        }
        onClear={() => onListSearchQueryChange('')}
        onArrowNavigate={onSearchArrowNavigate}
        onEnter={onSearchEnter}
        onBlur={onSearchBlur}
      />
    </>
  )
}
