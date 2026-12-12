import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { documentsApi } from '../../api'
import Button from '../../components/ui/Button/Button'
import { TextField, TextareaField } from '../../components/ui/Field/Field'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { fromStoredContent, toStoredContent } from '../../utils/richText'
import DocumentPaper from '../Editor/DocumentPaper'
import { pageGeometry } from '../Editor/pageSetup'
import '../Editor/Editor.css'
import '../Editor/DocumentPaper.css'
import './SharedDocument.css'

export default function SharedDocument() {
  const { token } = useParams()
  const paperRef = useRef(null)
  const editableRef = useRef(null)
  const [document, setDocument] = useState(null)
  const [permission, setPermission] = useState('view')
  const [comments, setComments] = useState([])
  const [title, setTitle] = useState('')
  const [dirty, setDirty] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [refreshError, setRefreshError] = useState('')
  const [notice, setNotice] = useState('')
  const [conflict, setConflict] = useState(false)
  const [reviewerName, setReviewerName] = useState('')
  const [reviewSubmitted, setReviewSubmitted] = useState(false)
  const [commentText, setCommentText] = useState('')
  const [commenting, setCommenting] = useState(false)
  const [commentError, setCommentError] = useState('')
  const geometry = pageGeometry({ pageSize: 'a4', orientation: 'portrait', margins: 'normal' })
  const canEdit = permission === 'edit'

  useDocumentTitle(title ? `${title} · Shared document` : 'Shared document')

  const loadDocument = useCallback(async () => {
    setLoading(true)
    setError('')
    setRefreshError('')
    setNotice('')
    setConflict(false)
    try {
      const result = await documentsApi.getShared(token)
      paperRef.current?.setHtml(fromStoredContent(result.document.content))
      setDocument(result.document)
      setTitle(result.document.title)
      setPermission(result.permission)
      setComments(result.comments ?? [])
      setDirty(false)
      setReviewSubmitted(false)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => { loadDocument() }, [loadDocument])

  useEffect(() => {
    if (!document || !token) return undefined
    let active = true
    const timer = window.setInterval(async () => {
      try {
        const latest = await documentsApi.getShared(token)
        if (!active) return
        setRefreshError('')
        setPermission(latest.permission)
        setComments(latest.comments ?? [])
        if (latest.document.updatedAt === document.updatedAt) return
        if (dirty || saving) {
          setConflict(true)
          setNotice('The owner updated the document while you were editing. Your changes are safe; reload the latest version before submitting.')
          return
        }
        paperRef.current?.setHtml(fromStoredContent(latest.document.content))
        setDocument(latest.document)
        setTitle(latest.document.title)
        setDirty(false)
        setReviewSubmitted(false)
        setConflict(false)
        setError('')
        setNotice('The owner updated the document. The latest version is ready for your next correction.')
      } catch (cause) {
        if (!active) return
        setRefreshError(cause.message)
        if (cause.status === 404) {
          setDocument(null)
          setError(cause.message)
        }
      }
    }, 10000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [document, dirty, saving, token])

  const save = async () => {
    if (!document || !dirty || saving) return
    if (!reviewerName.trim()) {
      setError('Enter your name so the owner can identify your change request.')
      return
    }
    setSaving(true)
    setError('')
    setNotice('')
    setConflict(false)
    try {
      const result = await documentsApi.saveShared(token, {
        title: title.trim(),
        content: toStoredContent(paperRef.current?.getHtml() ?? ''),
        updatedAt: document.updatedAt,
        reviewerName: reviewerName.trim(),
      })
      setDirty(false)
      setReviewSubmitted(true)
      setRefreshError('')
      setNotice(`Your changes were sent to the owner for review (request #${result.changeRequest.id}).`)
    } catch (cause) {
      setError(cause.message)
      setConflict(cause.status === 409)
    } finally {
      setSaving(false)
    }
  }

  const markDirty = () => {
    setDirty(true)
    setReviewSubmitted(false)
    setNotice('')
  }

  const addComment = async (event) => {
    event.preventDefault()
    setCommentError('')
    setCommenting(true)
    try {
      const result = await documentsApi.addSharedComment(token, {
        authorName: reviewerName.trim(),
        content: commentText.trim(),
      })
      setComments((current) => [...current, result.comment])
      setCommentText('')
    } catch (cause) {
      setCommentError(cause.message)
    } finally {
      setCommenting(false)
    }
  }

  return (
    <main className="shared-page">
      <header className="shared-header">
        <div className="shared-brand">
          <span className="shared-brand-mark" aria-hidden="true">R</span>
          <span>ResearchMate</span>
        </div>
        <span className={`shared-access ${canEdit ? 'can-edit' : ''}`}>
          {canEdit ? 'Can edit and comment' : 'View only'}
        </span>
      </header>

      {loading ? <p className="shared-message" role="status">Loading shared document…</p> : error && !document ? (
        <section className="shared-unavailable" role="alert">
          <h1>Document unavailable</h1>
          <p>{error}</p>
        </section>
      ) : document && (
        <>
          <section className="shared-document-heading">
            {canEdit ? (
              <input
                className="shared-title"
                aria-label="Document title"
                maxLength={200}
                value={title}
                onChange={(event) => { setTitle(event.target.value); markDirty() }}
              />
            ) : <h1 className="shared-title-readonly">{title}</h1>}
            <div className="shared-document-actions">
              <span className="shared-save-status" role="status">
                {!canEdit ? 'View only' : dirty ? 'Unsaved changes' : reviewSubmitted ? 'Awaiting owner review' : 'Original document unchanged'}
              </span>
              {canEdit && (
                <Button variant="primary" onClick={save} loading={saving} disabled={!dirty || !reviewerName.trim()}>
                  Submit for review
                </Button>
              )}
            </div>
          </section>

          {canEdit && (
            <section className="shared-reviewer-identity">
              <TextField
                label="Your name"
                hint="The document owner will see this name on your change requests and comments."
                autoComplete="name"
                maxLength={80}
                required
                value={reviewerName}
                onChange={(event) => setReviewerName(event.target.value)}
              />
            </section>
          )}

          {error && <p className="shared-error" role="alert">{error}</p>}
          {refreshError && <p className="shared-error" role="alert">Could not check for document updates: {refreshError}</p>}
          {notice && <p className="shared-notice" role="status">{notice}</p>}
          {conflict && <Button onClick={loadDocument} loading={loading}>Reload latest version</Button>}

          <section className="shared-paper-card" aria-label="Shared document">
            <DocumentPaper
              ref={paperRef}
              editableRef={editableRef}
              geometry={geometry}
              zoom={1}
              spellcheck
              readOnly={!canEdit}
              onInput={markDirty}
            />
          </section>

          {canEdit && (
            <section className="shared-review" aria-labelledby="shared-review-title">
              <h2 id="shared-review-title">Review comments</h2>
              <form className="shared-comment-form" onSubmit={addComment}>
                <TextareaField
                  label="Comment"
                  maxLength={5000}
                  required
                  rows={3}
                  value={commentText}
                  onChange={(event) => setCommentText(event.target.value)}
                />
                {commentError && <p className="shared-error" role="alert">{commentError}</p>}
                <Button type="submit" variant="primary" icon="send" loading={commenting} disabled={!reviewerName.trim()}>
                  Add comment
                </Button>
              </form>

              <div className="shared-comment-list">
                {comments.length ? comments.map((comment) => (
                  <article className="shared-comment" key={comment.id}>
                    <header><strong>{comment.authorName}</strong><time>{new Date(comment.createdAt).toLocaleString()}</time></header>
                    <p>{comment.content}</p>
                  </article>
                )) : <p className="shared-no-comments">No comments yet. Add the first review note above.</p>}
              </div>
            </section>
          )}
          {canEdit && reviewSubmitted && (
            <p className="shared-view-note" role="status">
              Your submitted changes are awaiting the owner’s approval. They will not replace the original until accepted.
            </p>
          )}
          {canEdit && (
            <p className="shared-view-note">
              Saving submits your edits as a review request; the owner must accept them before they change the document.
            </p>
          )}
          {!canEdit && <p className="shared-view-note">You can view this document, but this link does not allow editing or comments.</p>}
        </>
      )}
      <footer className="shared-footer">Shared with ResearchMate</footer>
    </main>
  )
}
