import { uiDateTimeFormat } from '@/i18n/ui-intl-formatters'
import { formatUiRelativeTime } from '@/i18n/relative-time-format'
// Include the zone to distinguish repeated times when clocks fall back.
const GIT_HISTORY_TIMESTAMP_OPTIONS: Intl.DateTimeFormatOptions = {
  dateStyle: 'medium',
  timeStyle: 'long'
}

const GIT_GRAPH_TIMESTAMP_OPTIONS: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23'
}

function gitHistoryDate(timestamp: number | undefined): Date | undefined {
  if (timestamp == null || !Number.isFinite(timestamp)) {
    return undefined
  }
  const date = new Date(timestamp)
  return Number.isNaN(date.getTime()) ? undefined : date
}

export function formatGitHistoryTimestamp(
  timestamp: number | undefined,
  intlLocale?: string
): string {
  const date = gitHistoryDate(timestamp)
  return date ? uiDateTimeFormat(GIT_HISTORY_TIMESTAMP_OPTIONS, intlLocale).format(date) : ''
}

export function formatGitGraphTimestamp(
  timestamp: number | undefined,
  intlLocale?: string
): string {
  const date = gitHistoryDate(timestamp)
  if (!date) {
    return ''
  }
  const { day, month, year, hour, minute } = Object.fromEntries(
    uiDateTimeFormat(GIT_GRAPH_TIMESTAMP_OPTIONS, intlLocale)
      .formatToParts(date)
      .map(({ type, value }) => [type, value])
  )
  return `${day} ${month} ${year} ${hour}:${minute}`
}

/** Relative commit age ("2 hours ago") for compact commit rows. */
export function formatGitHistoryAge(timestamp: number | undefined, intlLocale?: string): string {
  if (timestamp == null || !Number.isFinite(timestamp)) {
    return ''
  }
  return formatUiRelativeTime(timestamp - Date.now(), intlLocale)
}
