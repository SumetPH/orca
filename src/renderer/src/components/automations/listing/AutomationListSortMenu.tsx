import { ArrowDownUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useTranslate } from '@/i18n/use-translate'
import type { AutomationListSort } from './automation-list-view'

export function AutomationListSortMenu({
  sort,
  onChange
}: {
  sort: AutomationListSort | null
  onChange: (sort: AutomationListSort | null) => void
}): React.JSX.Element {
  const t = useTranslate()
  const options: { sort: AutomationListSort | null; label: string }[] = [
    {
      sort: null,
      label: t('auto.components.automations.AutomationListSortMenu.defaultOrder', 'Default order')
    },
    {
      sort: { field: 'name', direction: 'asc' },
      label: t('auto.components.automations.AutomationListSortMenu.nameAscending', 'Name (A–Z)')
    },
    {
      sort: { field: 'name', direction: 'desc' },
      label: t('auto.components.automations.AutomationListSortMenu.nameDescending', 'Name (Z–A)')
    },
    {
      sort: { field: 'nextRun', direction: 'asc' },
      label: t(
        'auto.components.automations.AutomationListSortMenu.nextRunSoonest',
        'Next run (soonest first)'
      )
    },
    {
      sort: { field: 'nextRun', direction: 'desc' },
      label: t(
        'auto.components.automations.AutomationListSortMenu.nextRunLatest',
        'Next run (latest first)'
      )
    },
    {
      sort: { field: 'lastRun', direction: 'desc' },
      label: t(
        'auto.components.automations.AutomationListSortMenu.lastRunNewest',
        'Last run (newest first)'
      )
    },
    {
      sort: { field: 'lastRun', direction: 'asc' },
      label: t(
        'auto.components.automations.AutomationListSortMenu.lastRunOldest',
        'Last run (oldest first)'
      )
    }
  ]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="toolbar">
          <ArrowDownUp aria-hidden="true" className="size-3.5" />
          {t('auto.components.automations.AutomationListSortMenu.sort', 'Sort')}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={sortValue(sort)}>
          {options.map((option) => {
            const value = sortValue(option.sort)
            return (
              <DropdownMenuRadioItem
                key={value}
                value={value}
                onSelect={() => onChange(option.sort)}
              >
                {option.label}
              </DropdownMenuRadioItem>
            )
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function sortValue(sort: AutomationListSort | null): string {
  return sort ? `${sort.field}:${sort.direction}` : 'default'
}
