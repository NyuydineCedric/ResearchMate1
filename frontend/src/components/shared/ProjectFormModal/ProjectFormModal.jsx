import { useState } from 'react'
import Button from '../../ui/Button/Button'
import Modal from '../../ui/Modal/Modal'
import { SelectField, TextField, TextareaField } from '../../ui/Field/Field'
import { STATUS_LABELS } from '../../ui/StatusChip/StatusChip'
import { useProjects } from '../../../context/ProjectsContext'
import { useToast } from '../../../context/ToastContext'
import './ProjectFormModal.css'

const EMPTY = { title: '', researchArea: '', description: '', status: 'active', dueDate: '' }

/** Create (no `project`) or edit (`project`) a research project. */
export default function ProjectFormModal({ open, project, onClose, onSaved }) {
  return (
    <Modal open={open} onClose={onClose} title={project ? 'Edit project' : 'Start a project'}
      description={project ? undefined : 'Give your research a home. You can change everything later.'}>
      <ProjectForm key={project?.id ?? 'new'} project={project} onClose={onClose} onSaved={onSaved} />
    </Modal>
  )
}

function ProjectForm({ project, onClose, onSaved }) {
  const { create, update } = useProjects()
  const toast = useToast()
  const [values, setValues] = useState(() => (project ? {
    title: project.title,
    researchArea: project.researchArea ?? '',
    description: project.description ?? '',
    status: project.status,
    dueDate: project.dueDate ?? '',
  } : EMPTY))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const set = (name) => (event) => setValues((current) => ({ ...current, [name]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    if (!values.title.trim()) {
      setError('Add a title so you can find this project later.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const saved = project ? await update(project.id, values) : await create(values)
      toast.success(project ? 'Project updated.' : 'Project created.')
      onSaved?.(saved)
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="project-form" onSubmit={submit} noValidate>
      <TextField label="Project title" value={values.title} onChange={set('title')} maxLength={200} autoFocus
        placeholder="e.g. Social media use and student wellbeing" />
      <TextField label="Research area" optional value={values.researchArea} onChange={set('researchArea')} maxLength={120}
        placeholder="e.g. Psychology, Public health" />
      <TextareaField label="Research question or notes" optional rows={3} value={values.description}
        onChange={set('description')} maxLength={5000} placeholder="What are you investigating?"
        hint="The AI assistant uses this as context when you pick the project." />
      <div className="project-form-row">
        <SelectField label="Status" value={values.status} onChange={set('status')}>
          {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </SelectField>
        <TextField label="Deadline" optional type="date" value={values.dueDate} onChange={set('dueDate')} />
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="project-form-actions">
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary" loading={saving}>{project ? 'Save changes' : 'Create project'}</Button>
      </div>
    </form>
  )
}
