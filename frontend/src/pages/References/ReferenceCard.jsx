import { useState } from 'react'
import Button, { IconButton } from '../../components/ui/Button/Button'
import Icon from '../../components/ui/Icon/Icon'
import { formatCitation, referenceTypeLabel } from '../../utils/citations'
import './ReferenceCard.css'

export default function ReferenceCard({ reference, onEdit, onDelete, onCopy }) {
  const [expanded, setExpanded] = useState(false)
  const abstract = reference.abstract || ''
  const long = abstract.length > 180
  const citation = formatCitation(reference)

  return (
    <article className="reference-card">
      <header className="reference-card-header">
        <div className="reference-card-heading">
          <h3>{reference.title}</h3>
          <p className="reference-authors">{reference.authors || 'Author not provided'}</p>
          <p className="reference-meta">
            <span className="reference-type">{referenceTypeLabel(reference.type)}</span>
            {reference.year && <span>{reference.year}</span>}
          </p>
        </div>
        <div className="reference-icons">
          <IconButton icon="edit" label={`Edit ${reference.title}`} size="sm" onClick={() => onEdit(reference)} />
          <IconButton icon="trash" label={`Delete ${reference.title}`} size="sm" onClick={() => onDelete(reference)} />
        </div>
      </header>

      {abstract && <p className={`reference-abstract${expanded ? ' is-expanded' : ''}`}>{abstract}</p>}
      {long && (
        <button type="button" className="reference-more" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
          {expanded ? 'Show less' : 'Read more'}
        </button>
      )}

      <p className="reference-citation" aria-label="Citation draft">{citation}</p>

      <div className="reference-card-actions">
        <Button size="sm" icon="copy" onClick={() => onCopy(citation, 'Citation copied.')}>Copy citation</Button>
        {reference.url && (
          <a className="btn btn-ghost btn-sm" href={reference.url} target="_blank" rel="noopener noreferrer">
            <Icon name="external" size={15} />
            <span className="btn-label">Open source</span>
          </a>
        )}
      </div>
    </article>
  )
}