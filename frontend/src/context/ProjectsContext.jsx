import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { projectsApi } from '../api'

const ProjectsContext = createContext(null)

/**
 * Projects are referenced by almost every page (project pickers, filters, dashboard), so they
 * are loaded once here and shared. Mutations update local state straight from the API response.
 */
export function ProjectsProvider({ children }) {
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const reload = useCallback(async () => {
    try {
      setProjects(await projectsApi.list())
      setError(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  const create = useCallback(async (input) => {
    const project = await projectsApi.create(input)
    setProjects((current) => [project, ...current])
    return project
  }, [])

  const update = useCallback(async (id, input) => {
    const project = await projectsApi.update(id, input)
    setProjects((current) => current.map((p) => (p.id === id ? project : p)))
    return project
  }, [])

  const remove = useCallback(async (id) => {
    await projectsApi.remove(id)
    setProjects((current) => current.filter((p) => p.id !== id))
  }, [])

  /** Optimistic: the slider moves instantly and rolls back if the save fails. */
  const setProgress = useCallback(async (id, progress) => {
    let previous
    setProjects((current) =>
      current.map((p) => {
        if (p.id !== id) return p
        previous = p.progress
        return { ...p, progress }
      }),
    )
    try {
      const saved = await projectsApi.setProgress(id, progress)
      setProjects((current) => current.map((p) => (p.id === id ? saved : p)))
    } catch (err) {
      setProjects((current) => current.map((p) => (p.id === id ? { ...p, progress: previous } : p)))
      throw err
    }
  }, [])

  const value = useMemo(
    () => ({ projects, loading, error, reload, create, update, remove, setProgress }),
    [projects, loading, error, reload, create, update, remove, setProgress],
  )
  return <ProjectsContext.Provider value={value}>{children}</ProjectsContext.Provider>
}

export function useProjects() {
  const context = useContext(ProjectsContext)
  if (!context) throw new Error('useProjects must be used inside <ProjectsProvider>')
  return context
}
