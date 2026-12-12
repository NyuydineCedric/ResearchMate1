import { useEffect, useState } from 'react'
import { documentsApi } from '../../api'
import Button from '../../components/ui/Button/Button'
import { fromStoredContent } from '../../utils/richText'
import './DocumentReview.css'

export default function DocumentReview({ document, onClose, onAccepted }) {
  const [changes, setChanges] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [selectedChange, setSelectedChange] = useState(null)
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!document?.id) return undefined
    let active = true
    const refresh = async () => {
      try {
        const nextChanges = await documentsApi.changes(document.id)
        if (!active) return
        setChanges(nextChanges)
        setSelectedId((current) => (
          current && nextChanges.some((change) => change.id === current && change.status === 'pending')
            ? current
            : nextChanges.find((change) => change.status === 'pending')?.id ?? null
        ))
        setError('')
      } catch (cause) {
        if (active) setError(cause.message)
      } finally {
        if (active) setLoading(false)
      }
    }
    refresh()
    const timer = window.setInterval(refresh, 10000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [document?.id])

  useEffect(() => {
    if (!document?.id || !selectedId) {
      setSelectedChange(null)
      return undefined
    }
    let active = true
    setSelectedChange(null)
    documentsApi.change(document.id, selectedId)
      .then((change) => { if (active) setSelectedChange(change) })
      .catch((cause) => { if (active) setError(cause.message) })
    return () => { active = false }
  }, [document?.id, selectedId])

  const decide = async (decision) => {
    if (!selectedChange || (decision === 'accept' && selectedChange.stale)) return
    setWorking(true)
    setError('')
    try {
      const result = await documentsApi.reviewChange(document.id, selectedChange.id, decision)
      if (decision === 'accept') onAccepted?.(result.document)
      const nextChanges = await documentsApi.changes(document.id)
      setChanges(nextChanges)
      const nextPending = nextChanges.find((change) => change.status === 'pending')
      if (nextPending) setSelectedId(nextPending.id)
      else onClose()
    } catch (cause) {
      setError(cause.message)
    } finally {
      setWorking(false)
    }
  }

  const currentHtml = document ? fromStoredContent(document.content) : ''
  const proposedHtml = selectedChange ? fromStoredContent(selectedChange.content) : ''

  return (
    <section className="document-review" aria-label="Review lecturer corrections">
      <header className="document-review-header">
        <div>
          <h2>Review corrections</h2>
          <p>Compare the saved document with the lecturer’s proposed version.</p>
        </div>
        <Button onClick={onClose}>Return to document</Button>
      </header>

      {error && <p className="document-review-error" role="alert">{error}</p>}
      {loading ? <p className="document-review-status">Loading review requests…</p> : changes.length > 0 && (
        <nav className="document-review-requests" aria-label="Pending correction requests">
          {changes.filter((change) => change.status === 'pending').map((change) => (
            <Button
              key={change.id}
              size="sm"
              variant={change.id === selectedId ? 'primary' : undefined}
              onClick={() => setSelectedId(change.id)}
            >
              {change.title} · {change.reviewerName}
            </Button>
          ))}
        </nav>
      )}

      {!loading && !changes.some((change) => change.status === 'pending') ? (
        <p className="document-review-status">There are no corrections awaiting review.</p>
      ) : selectedChange ? (
        <>
          <div className="document-review-meta">
            <strong>{selectedChange.title}</strong>
            <span>Submitted by {selectedChange.reviewerName}</span>
          </div>
          {selectedChange.stale && (
            <p className="document-review-warning" role="alert">
              The document has changed since this correction was submitted. Reject this outdated request; the reviewer can reload and resubmit.
            </p>
          )}
          <div className="document-review-columns">
            <section className="document-review-column" aria-label="Current saved version">
              <h3>Current version</h3>
              <article className="document-review-page">
                <h1>{document.title}</h1>
                <div dangerouslySetInnerHTML={{ __html: currentHtml }} />
              </article>
            </section>
            <section className="document-review-column" aria-label="Lecturer's proposed version">
              <h3>Lecturer’s proposed version</h3>
              <article className="document-review-page">
                <h1>{selectedChange.title}</h1>
                <div dangerouslySetInnerHTML={{ __html: proposedHtml }} />
              </article>
            </section>
          </div>
          <footer className="document-review-actions">
            <Button variant="primary" onClick={() => decide('accept')} loading={working} disabled={selectedChange.stale}>
              Accept changes
            </Button>
            <Button variant="danger" onClick={() => decide('reject')} loading={working}>
              Reject changes
            </Button>
          </footer>
        </>
      ) : !loading && changes.some((change) => change.status === 'pending') ? (
        <p className="document-review-status">Loading the selected correction…</p>
      ) : null}
    </section>
  )
}
