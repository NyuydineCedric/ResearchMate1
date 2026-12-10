import { useEffect } from 'react'

/** Asks the browser to confirm before the tab is closed/reloaded while there is unsaved work. */
export function useBeforeUnload(active) {
  useEffect(() => {
    if (!active) return undefined
    const handler = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [active])
}
