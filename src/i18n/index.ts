import { useCallback, useSyncExternalStore } from 'react'
import { en, type MessageKey } from './en'
import { fr } from './fr'

/**
 * Minimal, dependency-free i18n. The locale is a per-device preference kept in
 * localStorage (like client preferences), English by default. To add a locale,
 * create a `Record<MessageKey, string>` file and register it in CATALOGS.
 */
export type Locale = 'en' | 'fr'
export const LOCALES: { value: Locale; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'fr', label: 'Français' },
]

const CATALOGS: Record<Locale, Record<MessageKey, string>> = { en, fr }
const STORAGE_KEY = 'jean-locale-v1'

const listeners = new Set<() => void>()
let current: Locale | null = null

function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && value in CATALOGS
}

export function getLocale(): Locale {
  if (current) return current
  let stored: string | null = null
  try {
    stored = window.localStorage.getItem(STORAGE_KEY)
  } catch {
    // Storage unavailable: fall back to the default locale.
  }
  current = isLocale(stored) ? stored : 'en'
  return current
}

export function setLocale(locale: Locale) {
  current = locale
  try {
    window.localStorage.setItem(STORAGE_KEY, locale)
  } catch {
    // Keep the in-memory choice for this run.
  }
  if (typeof document !== 'undefined') document.documentElement.lang = locale
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function translate(
  key: MessageKey,
  vars?: Record<string, string | number>
): string {
  let text = CATALOGS[getLocale()][key] ?? en[key]
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, String(value))
    }
  }
  return text
}

/** Re-renders the caller when the locale changes; returns `t`. */
export function useT() {
  const locale = useSyncExternalStore(subscribe, getLocale, () => 'en' as const)
  return useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => {
      void locale
      return translate(key, vars)
    },
    [locale]
  )
}

export function useLocale(): [Locale, (locale: Locale) => void] {
  const locale = useSyncExternalStore(subscribe, getLocale, () => 'en' as const)
  return [locale, setLocale]
}

export type { MessageKey }
