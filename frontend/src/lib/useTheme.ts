import { useCallback, useEffect, useState } from 'react'
import { logger } from './logger'

/**
 * Portfolio light/dark theme, shared by the single-page Home and the
 * PublicLayout-wrapped sub-pages so the visitor's choice is consistent across
 * the whole public site. Persisted to localStorage; light is the default.
 */
export type Theme = 'dark' | 'light'

const THEME_KEY = 'pf-theme'
const THEME_EVENT = 'pf-theme-change'
const log = logger.child('theme')

export function readTheme(): Theme {
  if (typeof window === 'undefined') return 'light'
  return window.localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'
}

export function useTheme(): { theme: Theme; toggleTheme: () => void } {
  const [theme, setTheme] = useState<Theme>(readTheme)

  // Keep in sync if the theme is changed elsewhere (another mounted layout/tab).
  useEffect(() => {
    const sync = () => setTheme(readTheme())
    window.addEventListener(THEME_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(THEME_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: Theme = prev === 'dark' ? 'light' : 'dark'
      window.localStorage.setItem(THEME_KEY, next)
      window.dispatchEvent(new Event(THEME_EVENT))
      log.debug('theme changed', { theme: next })
      return next
    })
  }, [])

  return { theme, toggleTheme }
}
