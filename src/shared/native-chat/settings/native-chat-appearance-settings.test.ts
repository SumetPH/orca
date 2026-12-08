import { describe, expect, it } from 'vitest'
import {
  normalizeNativeChatAppearanceSettings,
  resetNativeChatAppearanceSettings,
  resolveNativeChatAppearanceSettings,
  resolveNativeChatFontWeights
} from './native-chat-appearance-settings'

describe('native chat appearance lineHeight persistence', () => {
  it('omits the default and clamps, rounds, and rejects invalid values', () => {
    expect(normalizeNativeChatAppearanceSettings({ lineHeight: 1.5 })).toBeUndefined()
    expect(normalizeNativeChatAppearanceSettings({ lineHeight: 1.504 })).toBeUndefined()
    expect(normalizeNativeChatAppearanceSettings({ lineHeight: Number.NaN })).toBeUndefined()
    expect(
      normalizeNativeChatAppearanceSettings({ lineHeight: Number.POSITIVE_INFINITY })
    ).toBeUndefined()
    expect(normalizeNativeChatAppearanceSettings({ lineHeight: '1.8' })).toBeUndefined()

    expect(normalizeNativeChatAppearanceSettings({ lineHeight: 0.5 })).toEqual({ lineHeight: 1.2 })
    expect(normalizeNativeChatAppearanceSettings({ lineHeight: 4 })).toEqual({ lineHeight: 2.2 })
    expect(normalizeNativeChatAppearanceSettings({ lineHeight: 1.666 })).toEqual({
      lineHeight: 1.67
    })
  })

  it('resolves defaults and resets lineHeight while keeping unknown future keys', () => {
    expect(resolveNativeChatAppearanceSettings(undefined).lineHeight).toBe(1.5)
    expect(resolveNativeChatAppearanceSettings({ lineHeight: 1.8 }).lineHeight).toBe(1.8)

    const withFutureKey = normalizeNativeChatAppearanceSettings({
      lineHeight: 1.8,
      fontSize: 15,
      futureSetting: 'keep'
    })
    expect(withFutureKey).toEqual({
      lineHeight: 1.8,
      fontSize: 15,
      futureSetting: 'keep'
    })
    expect(resetNativeChatAppearanceSettings(withFutureKey)).toEqual({
      futureSetting: 'keep'
    })
  })
})

describe('native chat appearance fontWeight persistence', () => {
  it('omits the default and clamps, rounds, and rejects invalid values', () => {
    expect(normalizeNativeChatAppearanceSettings({ fontWeight: 400 })).toBeUndefined()
    expect(normalizeNativeChatAppearanceSettings({ fontWeight: 400.4 })).toBeUndefined()
    expect(normalizeNativeChatAppearanceSettings({ fontWeight: Number.NaN })).toBeUndefined()
    expect(
      normalizeNativeChatAppearanceSettings({ fontWeight: Number.POSITIVE_INFINITY })
    ).toBeUndefined()
    expect(normalizeNativeChatAppearanceSettings({ fontWeight: '500' })).toBeUndefined()

    expect(normalizeNativeChatAppearanceSettings({ fontWeight: 50 })).toEqual({ fontWeight: 100 })
    expect(normalizeNativeChatAppearanceSettings({ fontWeight: 1200 })).toEqual({ fontWeight: 900 })
    expect(normalizeNativeChatAppearanceSettings({ fontWeight: 450.6 })).toEqual({
      fontWeight: 451
    })
  })

  it('resolves defaults, scaled weight levels, and resets fontWeight while keeping unknown keys', () => {
    expect(resolveNativeChatAppearanceSettings(undefined).fontWeight).toBe(400)
    expect(resolveNativeChatAppearanceSettings({ fontWeight: 500 }).fontWeight).toBe(500)

    expect(resolveNativeChatFontWeights(400)).toEqual({
      normal: 400,
      medium: 500,
      semibold: 600,
      bold: 700
    })
    expect(resolveNativeChatFontWeights(500)).toEqual({
      normal: 500,
      medium: 600,
      semibold: 700,
      bold: 800
    })
    expect(resolveNativeChatFontWeights(800)).toEqual({
      normal: 800,
      medium: 900,
      semibold: 900,
      bold: 900
    })

    const withFutureKey = normalizeNativeChatAppearanceSettings({
      fontWeight: 500,
      fontSize: 15,
      futureSetting: 'keep'
    })
    expect(withFutureKey).toEqual({
      fontWeight: 500,
      fontSize: 15,
      futureSetting: 'keep'
    })
    expect(resetNativeChatAppearanceSettings(withFutureKey)).toEqual({
      futureSetting: 'keep'
    })
  })
})
