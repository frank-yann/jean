import { useCallback, useSyncExternalStore } from 'react'
import { en, type MessageKey } from './en'
import { fr } from './fr'

/**
 * Minimal, dependency-free i18n. The locale is a per-device preference kept in
 * localStorage (like client preferences), English by default. To add a locale,
 * create a `Record<MessageKey, string>` file and register it in CATALOGS.
 */
export type Locale = 'en' | 'fr'
/** User choice: a fixed locale, or `system` to follow the browser language. */
export type LocalePreference = Locale | 'system'
export const LOCALES: { value: Locale; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'fr', label: 'Français' },
]

const CATALOGS: Record<Locale, Record<MessageKey, string>> = { en, fr }
const STORAGE_KEY = 'jean-locale-v1'
const DEFAULT_PREFERENCE: LocalePreference = 'system'
const DATE_TAGS: Record<Locale, string> = { en: 'en-US', fr: 'fr-FR' }

const listeners = new Set<() => void>()
let currentPreference: LocalePreference | null = null

function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && value in CATALOGS
}

function isPreference(value: unknown): value is LocalePreference {
  return value === 'system' || isLocale(value)
}

function browserLanguage(): string {
  return typeof navigator !== 'undefined' && navigator.language
    ? navigator.language
    : 'en-US'
}

function resolveSystemLocale(): Locale {
  const languages =
    typeof navigator !== 'undefined' && navigator.languages?.length
      ? navigator.languages
      : [browserLanguage()]
  for (const language of languages) {
    const base = language.toLowerCase().split('-')[0]
    if (isLocale(base)) return base
  }
  return 'en'
}

/** The stored choice (`system`, `en` or `fr`); `system` when nothing is stored. */
export function getLocalePreference(): LocalePreference {
  if (currentPreference) return currentPreference
  let stored: string | null = null
  try {
    stored = window.localStorage.getItem(STORAGE_KEY)
  } catch {
    // Storage unavailable: fall back to the default preference.
  }
  currentPreference = isPreference(stored) ? stored : DEFAULT_PREFERENCE
  return currentPreference
}

/** The locale actually in use (the `system` choice is resolved here). */
export function getLocale(): Locale {
  const preference = getLocalePreference()
  return preference === 'system' ? resolveSystemLocale() : preference
}

/** BCP 47 tag for Intl / `toLocale*String`, following the chosen language. */
export function getLocaleTag(): string {
  return getLocalePreference() === 'system'
    ? browserLanguage()
    : DATE_TAGS[getLocale()]
}

/** Sets `<html lang>` from the locale in use. Call at startup and on change. */
export function applyDocumentLanguage() {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = getLocale()
  }
}

export function setLocale(preference: LocalePreference) {
  currentPreference = preference
  try {
    window.localStorage.setItem(STORAGE_KEY, preference)
  } catch {
    // Keep the in-memory choice for this run.
  }
  applyDocumentLanguage()
  notifyListeners()
}

function notifyListeners() {
  for (const listener of listeners) listener()
}

/** In `system` mode, follows the browser language when it changes at runtime. */
function onSystemLanguageChange() {
  if (getLocalePreference() !== 'system') return
  applyDocumentLanguage()
  notifyListeners()
}

if (typeof window !== 'undefined') {
  window.addEventListener('languagechange', onSystemLanguageChange)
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

/**
 * Re-renders the caller when the language changes and returns the BCP 47 tag.
 * Call it in any component that formats dates or numbers with `getLocaleTag()`.
 */
export function useLocaleTag(): string {
  return useSyncExternalStore(subscribe, getLocaleTag, () => 'en-US')
}

/** The stored preference (`system` included) and its setter, for the selector. */
export function useLocale(): [
  LocalePreference,
  (preference: LocalePreference) => void,
] {
  const preference = useSyncExternalStore(
    subscribe,
    getLocalePreference,
    () => 'system' as const
  )
  return [preference, setLocale]
}

export type { MessageKey }
