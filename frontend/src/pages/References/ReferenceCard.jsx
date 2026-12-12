import { useState } from 'react'
import Button, { IconButton } from '../../components/ui/Button/Button'
import Icon from '../../components/ui/Icon/Icon'
import { formatCitation, referenceTypeLabel } from '../../utils/citations'
import './ReferenceCard.css'

export default function ReferenceCard({ reference, style, onEdit, onDelete, onCopy, onUploadPdf, onReadPdf }) {
  const [expanded, setExpanded] = useState(false)
  const abstract = reference.abstract || ''
  const long = abstract.length > 180
  const citation = formatCitation(reference, style)

  return (
    <article className="reference-card">
      <header className="reference-card-header">
        <div className="reference-card-heading">
          <h3>{reference.title}</h3>
          <p className="reference-authors">{reference.authors || 'Author not provided'}</p>
          <p className="reference-meta">
            <span className="reference-type">{referenceTypeLabel(reference.type)}</span>
            {reference.year && <span>{reference.year}</span>}
            {reference.journal && <span>{reference.journal}</span>}
          </p>
        </div>
        <div className="reference-icons">
          <IconButton icon="edit" label={`Edit ${reference.title}`} size="sm" onClick={() => onEdit(reference)} />
          <IconButton icon="trash" label={`Delete ${reference.title}`} size="sm" onClick={() => onDelete(reference)} />
        </div>
      </header>

      {abstract && <p className={`reference-abstract${expanded ? ' is-expanded' : ''}`}>{abstract}</p>}
      {reference.tags && <p className="reference-tags">{reference.tags.split(/\s*;\s*/).filter(Boolean).map((tag) => <span key={tag}>{tag}</span>)}</p>}
      {long && (
        <button type="button" className="reference-more" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
          {expanded ? 'Show less' : 'Read more'}
        </button>
      )}

      <p className="reference-citation" aria-label="Citation draft">{citation}</p>

      <div className="reference-card-actions">
        <Button size="sm" icon="copy" onClick={() => onCopy(formatCitation(reference, style), 'Citation copied.')}>Copy citation</Button>
        {reference.hasPdf
          ? <Button size="sm" icon="file" onClick={() => onReadPdf(reference)}>Read & annotate PDF</Button>
          : <Button size="sm" icon="plus" onClick={() => onUploadPdf(reference)}>Upload PDF</Button>}
        {(reference.url || reference.doi) && (
          <a className="btn btn-ghost btn-sm" href={reference.doi ? `https://doi.org/${reference.doi.replace(/^https?:\/\/doi\.org\//i, '')}` : reference.url} target="_blank" rel="noopener noreferrer">
            <Icon name="external" size={15} />
            <span className="btn-label">{reference.doi ? 'Open DOI' : 'Open source'}</span>
          </a>
        )}
      </div>
    </article>
  )
}