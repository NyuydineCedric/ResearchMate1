import { useMemo, useState } from 'react'
import Button, { IconButton } from '../../components/ui/Button/Button'
import EmptyState from '../../components/ui/EmptyState/EmptyState'
import { Input } from '../../components/ui/Field/Field'
import Icon from '../../components/ui/Icon/Icon'
import Panel from '../../components/ui/Panel/Panel'
import { Skeleton } from '../../components/ui/Spinner/Spinner'
import { relativeTime } from '../../utils/format'
import './SavedDocuments.css'

export default function SavedDocuments({ documents, loading, activeId, onOpen, onReview, onDelete }) {
  const [query, setQuery] = useState('')
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return needle ? documents.filter((d) => `${d.title} ${d.projectTitle ?? ''}`.toLowerCase().includes(needle)) : documents
  }, [documents, query])

  return (
    <Panel className="saved-docs" title="Saved documents" description={documents.length ? `${documents.length} in your workspace` : undefined} flush
      actions={documents.length > 4 && (
        <label className="saved-docs-search">
          <Icon name="search" size={15} />
          <Input type="search" aria-label="Search documents" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      )}>
      {loading && !documents.length ? (
        <div className="saved-docs-pad"><Skeleton height="4rem" /></div>
      ) : !documents.length ? (
        <div className="saved-docs-pad"><EmptyState compact icon="editor" title="Nothing saved yet" message="Write something above, give it a title and choose Save." /></div>
      ) : visible.length === 0 ? (
        <p className="saved-docs-pad saved-docs-none">No documents match “{query}”.</p>
      ) : (
        <ul className="saved-list">
          {visible.map((doc) => (
            <li key={doc.id} className={doc.id === activeId ? 'is-active' : ''}>
              <button type="button" className="saved-item" onClick={() => onOpen(doc.id)} aria-current={doc.id === activeId ? 'true' : undefined}>
                <Icon name="file" size={18} />
                <span className={`saved-title${doc.id === activeId ? ' marked' : ''}`}>{doc.title}</span>
                <span className="saved-project">{doc.projectTitle ?? 'No project'}</span>
                <span className="saved-time">{relativeTime(doc.updatedAt)}</span>
              </button>
              {doc.pendingChangeCount > 0 && (
                <Button
                  size="sm"
                  icon="chat"
                  className="saved-review-btn"
                  onClick={() => onReview(doc.id)}
                  aria-label={`Review ${doc.pendingChangeCount} pending correction${doc.pendingChangeCount === 1 ? '' : 's'} for ${doc.title}`}
                >
                  Review {doc.pendingChangeCount}
                </Button>
              )}
              <IconButton icon="trash" size="sm" label={`Delete ${doc.title}`} onClick={() => onDelete(doc)} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
