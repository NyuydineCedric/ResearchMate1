import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../../components/ui/Icon/Icon'
import { IconButton } from '../../components/ui/Button/Button'
import StatusChip from '../../components/ui/StatusChip/StatusChip'
import { describeDeadline, formatDate, relativeTime } from '../../utils/format'
import './ProjectCard.css'

export default function ProjectCard({ project, onEdit, onDelete, onProgress }) {
  const [draft, setDraft] = useState(project.progress)
  useEffect(() => setDraft(project.progress), [project.progress])

  const deadline = describeDeadline(project.dueDate)
  const showDeadlineTone = project.status !== 'completed'
  const urgent = deadline.tone === 'soon' || deadline.tone === 'late'
  const commit = () => { if (draft !== project.progress) onProgress(project, draft) }

  return (
    <article className="project-card">
      <div className="project-card-main">
        <div className="project-card-title">
          <h3><Link to={`/projects/${project.id}`}>{project.title}</Link></h3>
          <StatusChip status={project.status} />
        </div>
        {project.description && <p className="project-card-description">{project.description}</p>}
        <p className="project-card-meta">
          <span>{project.researchArea || 'No research area set'}</span>
          <span>Updated {relativeTime(project.updatedAt)}</span>
        </p>
      </div>

      <div className="project-card-progress">
        <input
          className="progress-slider"
          type="range" min="0" max="100" step="5" value={draft}
          style={{ '--fill': `${draft}%`, '--bar': project.status === 'completed' ? 'var(--ok)' : 'var(--pen)' }}
          aria-label={`Progress for ${project.title}`}
          aria-valuetext={`${draft} percent`}
          onChange={(event) => setDraft(Number(event.target.value))}
          onPointerUp={commit}
          onKeyUp={commit}
          onBlur={commit}
        />
        <strong>{draft}%</strong>
      </div>

      <div className="project-card-schedule">
        <p className={`project-card-deadline${showDeadlineTone ? ` tone-${deadline.tone}` : ''}`}>
          <Icon name="calendar" size={15} />
          <span>{formatDate(project.dueDate)}</span>
        </p>
        {project.dueDate && showDeadlineTone && (
          <p className="project-card-due"><span className={urgent ? 'marked' : ''}>{deadline.label}</span></p>
        )}
      </div>

      <div className="project-card-actions">
        <IconButton icon="edit" label={`Edit ${project.title}`} size="sm" onClick={() => onEdit(project)} />
        <IconButton icon="trash" label={`Delete ${project.title}`} size="sm" onClick={() => onDelete(project)} />
      </div>
    </article>
  )
}