import Button, { IconButton } from '../../components/ui/Button/Button'
import { Skeleton } from '../../components/ui/Spinner/Spinner'
import { relativeTime } from '../../utils/format'
import './ConversationList.css'

export default function ConversationList({ conversations, loading, activeId, onSelect, onNew, onDelete }) {
  return (
    <nav className="conversations" aria-label="Saved conversations">
      <Button variant="primary" icon="plus" onClick={onNew} className="conversations-new">New conversation</Button>
      {loading ? (
        <div className="conversations-loading"><Skeleton height="3rem" /><Skeleton height="3rem" /><Skeleton height="3rem" /></div>
      ) : conversations.length === 0 ? (
        <p className="conversations-empty">Your conversations are saved here so you can pick them up later.</p>
      ) : (
        <ul>
          {conversations.map((c) => (
            <li key={c.id} className={c.id === activeId ? 'is-active' : ''}>
              <button type="button" className="conversation-item" onClick={() => onSelect(c.id)} aria-current={c.id === activeId ? 'true' : undefined}>
                <span className={`conversation-title${c.id === activeId ? ' marked' : ''}`}>{c.title}</span>
                <span className="conversation-meta">{c.projectTitle ?? 'Workspace documents'} · {relativeTime(c.updatedAt)}</span>
              </button>
              <IconButton icon="trash" size="sm" label={`Delete conversation ${c.title}`} className="conversation-delete" onClick={() => onDelete(c)} />
            </li>
          ))}
        </ul>
      )}
    </nav>
  )
}
