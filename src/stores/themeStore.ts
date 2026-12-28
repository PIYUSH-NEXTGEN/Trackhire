import { create } from 'zustand'
import { preferencesRepository } from '@/db/repositories/preferences'
import { storageErrorMessage } from '@/lib/storageErrors'
import { THEMES, type ThemePreference } from '@/types/domain'

const STORAGE_KEY = 'trackhire-theme'
const PREFERENCE_KEY = 'theme'

type ResolvedTheme = 'light' | 'dark'

function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : false
}

function resolveTheme(theme: ThemePreference): ResolvedTheme {
  if (theme === 'system') return systemPrefersDark() ? 'dark' : 'light'
  return theme
}

function readCachedTheme(): ThemePreference {
  try {
    const cached = localStorage.getItem(STORAGE_KEY)
    return (THEMES as readonly string[]).includes(cached ?? '') ? (cached as ThemePreference) : 'light'
  } catch {
    return 'light'
  }
}

function applyTheme(theme: ThemePreference): ResolvedTheme {
  const resolved = resolveTheme(theme)
  document.documentElement.setAttribute('data-theme', resolved)
  document.documentElement.style.colorScheme = resolved
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Appearance cache is optional; IndexedDB remains the source of truth.
  }
  return resolved
}

interface ThemeState {
  theme: ThemePreference
  resolved: ResolvedTheme
  hydrated: boolean
  saveError: string | null
  init: () => Promise<void>
  setTheme: (theme: ThemePreference) => Promise<void>
  clearSaveError: () => void
}

let mediaListenerAttached = false
let themeChangeVersion = 0
const initialTheme = readCachedTheme()

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: initialTheme,
  resolved: resolveTheme(initialTheme),
  hydrated: false,
  saveError: null,

  init: async () => {
    const versionAtStart = themeChangeVersion
    let persisted: unknown = undefined
    try {
      persisted = await preferencesRepository.get<unknown>(PREFERENCE_KEY, undefined)
    } catch {
      // The database may be unavailable; fall back to the cached appearance.
    }
    if (versionAtStart !== themeChangeVersion) {
      set({ hydrated: true })
    } else {
      const theme: ThemePreference = (THEMES as readonly unknown[]).includes(persisted)
        ? (persisted as ThemePreference)
        : get().theme
      const resolved = applyTheme(theme)
      set({ theme, resolved, hydrated: true })
    }

    if (!mediaListenerAttached && typeof window !== 'undefined' && window.matchMedia) {
      mediaListenerAttached = true
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        const current = get().theme
        if (current === 'system') {
          set({ resolved: applyTheme('system') })
        }
      })
    }
  },

  setTheme: async (theme) => {
    const request = ++themeChangeVersion
    // Persist first so the UI never claims a preference that was not saved.
    try {
      await preferencesRepository.set(PREFERENCE_KEY, theme)
    } catch (error) {
      if (request === themeChangeVersion) {
        set({
          saveError: storageErrorMessage(
            error,
            'Could not save the theme preference. Your appearance was not changed.',
          ),
        })
      }
      return
    }
    if (request !== themeChangeVersion) return
    set({ theme, resolved: applyTheme(theme), saveError: null })
  },

  clearSaveError: () => set({ saveError: null }),
}))
