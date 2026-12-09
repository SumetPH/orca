/** Opt-in editor typography overrides. */
export type EditorTypographySettings = {
  /** Opt-in code-editor font; empty (the default) keeps following `terminalFontFamily`. */
  editorFontFamily?: string
  /** Font for rendered Markdown text. Empty follows the app font. */
  markdownFontFamily?: string
  /** Opt-in code-editor base size in px; unset keeps following `terminalFontSize`. */
  editorFontSize?: number
  /** Opt-in code-editor weight (100–900); unset keeps Monaco's regular weight. */
  editorFontWeight?: number
  /** Opt-in line-height multiplier of the editor font size; unset keeps Monaco's automatic spacing. */
  editorLineHeight?: number
  /** Same semantics as `terminalLigatures`, judged against the editor font; unset is off. */
  editorLigatures?: 'auto' | 'on' | 'off'
  /** macOS-only glyph smoothing for terminals and code editors; unset keeps the app-wide grayscale. */
  codeFontSmoothing?: 'grayscale' | 'native'
}
