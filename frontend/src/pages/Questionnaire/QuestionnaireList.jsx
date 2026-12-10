import { Skeleton } from '../../components/ui/Spinner/Spinner'
import { pluralize } from '../../utils/format'
import './QuestionnaireList.css'

export default function QuestionnaireList({ questionnaires, loading, activeId, onSelect }) {
  if (loading) return <div className="q-list-loading"><Skeleton height="3.5rem" /><Skeleton height="3.5rem" /></div>
  if (!questionnaires.length) return <p className="q-list-empty">Saved questionnaires will appear here.</p>
  return (
    <ul className="q-list" aria-label="Saved questionnaires">
      {questionnaires.map((q) => (
        <li key={q.id}>
          <button type="button" className={`q-list-item${q.id === activeId ? ' is-active' : ''}`} onClick={() => onSelect(q.id)} aria-current={q.id === activeId ? 'true' : undefined}>
            <span className={`q-list-title${q.id === activeId ? ' marked' : ''}`}>{q.title}</span>
            <span className="q-list-meta">{pluralize(q.items.length, 'question')} · {pluralize(q.responseCount ?? 0, 'response')}</span>
            {q.projectTitle && <span className="q-list-project">{q.projectTitle}</span>}
          </button>
        </li>
      ))}
    </ul>
  )
}
