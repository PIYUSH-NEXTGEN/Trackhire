import { afterEach, describe, expect, it, vi } from 'vitest'
import { preferencesRepository } from '@/db/repositories/preferences'
import { useThemeStore } from '@/stores/themeStore'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
  useThemeStore.setState({
    theme: 'light',
    resolved: 'light',
    hydrated: false,
    saveError: null,
  })
})

describe('theme store', () => {
  it('reports a visible error and keeps the current theme when saving fails', async () => {
    vi.spyOn(preferencesRepository, 'set').mockRejectedValue(new Error('storage blocked'))

    await useThemeStore.getState().setTheme('dark')

    const state = useThemeStore.getState()
    expect(state.theme).toBe('light')
    expect(state.resolved).toBe('light')
    expect(state.saveError).toBe(
      'Could not save the theme preference. Your appearance was not changed.',
    )
  })

  it('explains when browser storage is full', async () => {
    vi.spyOn(preferencesRepository, 'set').mockRejectedValue({ name: 'QuotaExceededError' })

    await useThemeStore.getState().setTheme('dark')

    expect(useThemeStore.getState().saveError).toContain('Browser storage is full')
  })

  it('applies the theme and clears any previous error when saving succeeds', async () => {
    vi.spyOn(preferencesRepository, 'set').mockResolvedValue(undefined)
    useThemeStore.setState({ saveError: 'old error' })

    await useThemeStore.getState().setTheme('dark')

    const state = useThemeStore.getState()
    expect(state.theme).toBe('dark')
    expect(state.resolved).toBe('dark')
    expect(state.saveError).toBeNull()
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('clears the error on request', () => {
    useThemeStore.setState({ saveError: 'some error' })

    useThemeStore.getState().clearSaveError()

    expect(useThemeStore.getState().saveError).toBeNull()
  })

  it('hydrates the persisted theme on start', async () => {
    vi.spyOn(preferencesRepository, 'get').mockResolvedValue('dark')

    await useThemeStore.getState().init()

    const state = useThemeStore.getState()
    expect(state.theme).toBe('dark')
    expect(state.resolved).toBe('dark')
    expect(state.hydrated).toBe(true)
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('ignores invalid persisted values and keeps the cached theme', async () => {
    useThemeStore.setState({ theme: 'light', resolved: 'light' })
    vi.spyOn(preferencesRepository, 'get').mockResolvedValue('purple')

    await useThemeStore.getState().init()

    expect(useThemeStore.getState().theme).toBe('light')
    expect(useThemeStore.getState().hydrated).toBe(true)
  })

  it('still hydrates from the cache when reading preferences fails', async () => {
    useThemeStore.setState({ theme: 'dark', resolved: 'dark' })
    vi.spyOn(preferencesRepository, 'get').mockRejectedValue(new Error('db closed'))

    await useThemeStore.getState().init()

    const state = useThemeStore.getState()
    expect(state.theme).toBe('dark')
    expect(state.resolved).toBe('dark')
    expect(state.hydrated).toBe(true)
  })

  it('does not overwrite a newer theme choice when startup hydration finishes late', async () => {
    let resolvePersisted: (value: unknown) => void = () => undefined
    vi.spyOn(preferencesRepository, 'get').mockReturnValue(
      new Promise((resolve) => {
        resolvePersisted = resolve
      }) as Promise<unknown>,
    )
    vi.spyOn(preferencesRepository, 'set').mockResolvedValue(undefined)

    const initPromise = useThemeStore.getState().init()
    await useThemeStore.getState().setTheme('dark')
    resolvePersisted('light')
    await initPromise

    const state = useThemeStore.getState()
    expect(state.theme).toBe('dark')
    expect(state.resolved).toBe('dark')
    expect(state.hydrated).toBe(true)
  })
})
