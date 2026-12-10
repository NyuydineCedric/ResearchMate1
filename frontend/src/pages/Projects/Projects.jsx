import { useMemo, useState } from 'react'
import Button from '../../components/ui/Button/Button'
import EmptyState from '../../components/ui/EmptyState/EmptyState'
import { Input, Select } from '../../components/ui/Field/Field'
import Icon from '../../components/ui/Icon/Icon'
import PageHeader from '../../components/ui/PageHeader/PageHeader'
import { ErrorMessage, Skeleton } from '../../components/ui/Spinner/Spinner'
import Tabs from '../../components/ui/Tabs/Tabs'
import ProjectFormModal from '../../components/shared/ProjectFormModal/ProjectFormModal'
import { useProjects } from '../../context/ProjectsContext'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../hooks/useConfirm'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import ProjectCard from './ProjectCard'
import './Projects.css'

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'In progress' },
  { id: 'planning', label: 'Planning' },
  { id: 'paused', label: 'Paused' },
  { id: 'completed', label: 'Completed' },
]

const SORTERS = {
  deadline: (a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'),
  updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
  progress: (a, b) => b.progress - a.progress,
  title: (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }),
}

export default function Projects() {
  useDocumentTitle('Projects')
  const { projects, loading, error, reload, remove, setProgress } = useProjects()
  const toast = useToast()
  const [confirm, confirmDialog] = useConfirm()

  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState('deadline')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null) // null | 'new' | project

  const counts = useMemo(() => {
    const result = { all: projects.length }
    projects.forEach((p) => { result[p.status] = (result[p.status] ?? 0) + 1 })
    return result
  }, [projects])

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return projects
      .filter((p) => filter === 'all' || p.status === filter)
      .filter((p) => !needle || `${p.title} ${p.researchArea} ${p.description}`.toLowerCase().includes(needle))
      .sort(SORTERS[sort])
  }, [projects, filter, sort, query])

  const handleDelete = async (project) => {
    const ok = await confirm({
      title: `Delete “${project.title}”?`,
      message: 'Documents, datasets and questionnaires linked to this project are kept, but they will no longer belong to a project.',
      confirmLabel: 'Delete project',
      danger: true,
    })
    if (!ok) return
    try {
      await remove(project.id)
      toast.success('Project deleted.')
    } catch (err) {
      toast.error(err.message)
    }
  }

  const handleProgress = async (project, value) => {
    try {
      await setProgress(project.id, value)
    } catch (err) {
      toast.error(`Progress was not saved. ${err.message}`)
    }
  }

  const isEmpty = !loading && projects.length === 0

  let content
  if (loading) {
    content = (
      <div className="projects-loading">
        {[0, 1, 2].map((n) => <Skeleton key={n} height="6rem" className="projects-skeleton" />)}
      </div>
    )
  } else if (isEmpty) {
    content = error ? null : (
      <section className="projects-empty">
        <span className="projects-empty-icon"><Icon name="projects" size={24} /></span>
        <h2>Start your first project</h2>
        <p>Add a title and a deadline. You can then keep your research question, documents, references and data together.</p>
        <Button variant="primary" icon="plus" onClick={() => setEditing('new')}>New project</Button>
      </section>
    )
  } else {
    content = (
      <section className="projects-panel">
        <div className="projects-tabs">
          <Tabs label="Filter by status" value={filter} onChange={setFilter}
            tabs={FILTERS.map((f) => ({ ...f, count: counts[f.id] ?? 0 }))} />
        </div>

        <div className="projects-toolbar">
          <label className="projects-search">
            <Icon name="search" size={17} />
            <Input type="search" placeholder="Search projects" aria-label="Search projects" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <label className="projects-sort">
            <span>Sort by</span>
            <Select aria-label="Sort projects" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="deadline">Deadline</option>
              <option value="updated">Recently updated</option>
              <option value="progress">Progress</option>
              <option value="title">Title</option>
            </Select>
          </label>
        </div>

        {visible.length === 0 ? (
          <div className="projects-none">
            <EmptyState compact icon="search" title="No matching projects" message="Try a different status or search term." />
          </div>
        ) : (
          <div className="projects-list">
            {visible.map((project) => (
              <ProjectCard key={project.id} project={project} onEdit={setEditing} onDelete={handleDelete} onProgress={handleProgress} />
            ))}
          </div>
        )}
      </section>
    )
  }

  return (
    <div className="projects-page">
      <PageHeader
        title="Projects"
        subtitle="Keep each research question, its progress and its deadline in one place."
        actions={isEmpty && !error ? null : <Button variant="primary" icon="plus" onClick={() => setEditing('new')}>New project</Button>}
      />

      {error && <ErrorMessage onRetry={reload}>{error}</ErrorMessage>}
      {content}

      <ProjectFormModal
        open={editing !== null}
        project={editing && editing !== 'new' ? editing : undefined}
        onClose={() => setEditing(null)}
      />
      {confirmDialog}
    </div>
  )
}