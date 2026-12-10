import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Loads data when the component mounts (or when `deps` change) and exposes reload/setData.
 * Ignores results from superseded requests, so fast navigation never shows stale data.
 *
 *   const { data, loading, error, reload } = useFetch(() => documentsApi.list(), [])
 */
export function useFetch(fetcher, deps = [], { initialData = null } = {}) {
  const [state, setState] = useState({ data: initialData, loading: true, error: null })
  const fetcherRef = useRef(fetcher)
  const requestId = useRef(0)
  fetcherRef.current = fetcher

  const load = useCallback(async ({ silent = false } = {}) => {
    const id = ++requestId.current
    if (!silent) setState((previous) => ({ ...previous, loading: true, error: null }))
    try {
      const data = await fetcherRef.current()
      if (id === requestId.current) setState({ data, loading: false, error: null })
      return data
    } catch (error) {
      if (id === requestId.current) {
        setState((previous) => ({ ...previous, loading: false, error: error.message }))
      }
      return undefined
    }
  }, [])

  useEffect(() => {
    load()
    return () => {
      requestId.current++
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  const setData = useCallback((updater) => {
    setState((previous) => ({
      ...previous,
      data: typeof updater === 'function' ? updater(previous.data) : updater,
    }))
  }, [])

  return { ...state, reload: load, setData }
}
