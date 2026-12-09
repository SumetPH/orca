import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { translate } from '@/i18n/i18n'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { FontAutocomplete } from '../appearance/fonts/FontAutocomplete'
import { SettingsRow } from '../form-controls/SettingsFormControls'
import { GENERAL_SETTING_ANCHORS } from '../general/general-setting-anchors'
import { translateSearchKeyword } from '../search/settings-search-keywords'
import { SearchableSetting } from '../section-layout/SearchableSetting'

export function getMarkdownFontFamilySearchEntry(t: Translate = translate) {
  return {
    title: t('settings.general.markdownFontFamily.title', 'Markdown font family'),
    description: t(
      'settings.general.markdownFontFamily.description',
      'Font for text in the rich editor and preview. Leave empty to follow the app font.'
    ),
    keywords: translateSearchKeyword(
      'settings.general.markdownFontFamily.keywords',
      'markdown font family typography preview rich editor',
      undefined,
      t
    )
  }
}

export function MarkdownFontFamilySetting({
  settings,
  updateSettings,
  fontSuggestions,
  onRequestFontSuggestions
}: {
  settings: GlobalSettings
  updateSettings: (updates: Partial<GlobalSettings>) => void
  fontSuggestions: string[]
  onRequestFontSuggestions?: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const entry = getMarkdownFontFamilySearchEntry(t)
  const appFont = t('settings.general.markdownFontFamily.default', 'Same as app font')

  return (
    <SearchableSetting id={GENERAL_SETTING_ANCHORS.markdownFontFamily} {...entry}>
      <SettingsRow
        label={entry.title}
        description={entry.description}
        control={
          <FontAutocomplete
            ariaLabel={entry.title}
            value={
              typeof settings.markdownFontFamily === 'string' ? settings.markdownFontFamily : ''
            }
            suggestions={fontSuggestions}
            onRequestSuggestions={onRequestFontSuggestions}
            placeholder={appFont}
            defaultOptionLabel={appFont}
            commitMode="blur"
            onChange={(value) => updateSettings({ markdownFontFamily: value })}
          />
        }
      />
    </SearchableSetting>
  )
}
