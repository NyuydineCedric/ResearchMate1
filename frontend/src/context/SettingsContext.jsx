import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { readStorage, writeStorage } from '../hooks/useLocalStorage'

// Same storage key as the original app, so existing preferences carry over.
export const SETTINGS_KEY = 'researchmate.settings'

export const DEFAULT_SETTINGS = {
  autoSave: true,
  compactMode: false,
  theme: 'system', // 'system' | 'light' | 'dark'
  spellcheck: true,
  pageSize: 'a4',
  orientation: 'portrait',
  margins: 'normal',
}

const SettingsContext = createContext(null)

const prefersDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches

function applyTheme(theme) {
  const resolved = theme === 'system' ? (prefersDark() ? 'dark' : 'light') : theme
  document.documentElement.dataset.theme = resolved
  return resolved
}

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(() => ({ ...DEFAULT_SETTINGS, ...readStorage(SETTINGS_KEY, {}) }))

  const update = useCallback((patch) => {
    setSettings((current) => {
      const next = { ...current, ...patch }
      writeStorage(SETTINGS_KEY, next)
      return next
    })
  }, [])

  useEffect(() => {
    applyTheme(settings.theme)
    if (settings.theme !== 'system') return undefined
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyTheme('system')
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [settings.theme])

  useEffect(() => {
    if (settings.compactMode) document.documentElement.dataset.density = 'compact'
    else delete document.documentElement.dataset.density
  }, [settings.compactMode])

  const value = useMemo(() => ({ settings, update }), [settings, update])
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export function useSettings() {
  const context = useContext(SettingsContext)
  if (!context) throw new Error('useSettings must be used inside <SettingsProvider>')
  return context
}
