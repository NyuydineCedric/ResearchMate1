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
  const [conflict, setConflict] = useState(false)
  const [authorName, setAuthorName] = useState('')
  const [commentText, setCommentText] = useState('')
  const [commenting, setCommenting] = useState(false)
  const [commentError, setCommentError] = useState('')
  const geometry = pageGeometry({ pageSize: 'a4', orientation: 'portrait', margins: 'normal' })
  const canEdit = permission === 'edit'

  useDocumentTitle(title ? `${title} · Shared document` : 'Shared document')

  const loadDocument = useCallback(async () => {
    setLoading(true)
    setError('')
    setConflict(false)
    try {
      const result = await documentsApi.getShared(token)
      paperRef.current?.setHtml(fromStoredContent(result.document.content))
      setDocument(result.document)
      setTitle(result.document.title)
      setPermission(result.permission)
      setComments(result.comments ?? [])
      setDirty(false)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => { loadDocument() }, [loadDocument])

  const save = async () => {
    if (!document || !dirty || saving) return
    setSaving(true)
    setError('')
    setConflict(false)
    try {
      const result = await documentsApi.saveShared(token, {
        title: title.trim(),
        content: toStoredContent(paperRef.current?.getHtml() ?? ''),
        updatedAt: document.updatedAt,
      })
      setDocument((current) => ({ ...current, title: title.trim(), updatedAt: result.updatedAt }))
      setDirty(false)
    } catch (cause) {
      setError(cause.message)
      setConflict(cause.status === 409)
    } finally {
      setSaving(false)
    }
  }

  const addComment = async (event) => {
    event.preventDefault()
    setCommentError('')
    setCommenting(true)
    try {
      const result = await documentsApi.addSharedComment(token, {
        authorName: authorName.trim(),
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
                onChange={(event) => { setTitle(event.target.value); setDirty(true) }}
              />
            ) : <h1 className="shared-title-readonly">{title}</h1>}
            <div className="shared-document-actions">
              <span className="shared-save-status" role="status">{dirty ? 'Unsaved changes' : 'All changes saved'}</span>
              {canEdit && <Button variant="primary" onClick={save} loading={saving} disabled={!dirty}>Save changes</Button>}
            </div>
          </section>

          {error && <p className="shared-error" role="alert">{error}</p>}
          {conflict && <Button onClick={loadDocument} loading={loading}>Reload latest version</Button>}

          <section className="shared-paper-card" aria-label="Shared document">
            <DocumentPaper
              ref={paperRef}
              editableRef={editableRef}
              geometry={geometry}
              zoom={1}
              spellcheck
              readOnly={!canEdit}
              onInput={() => setDirty(true)}
            />
          </section>

          {canEdit && (
            <section className="shared-review" aria-labelledby="shared-review-title">
              <h2 id="shared-review-title">Review comments</h2>
              <form className="shared-comment-form" onSubmit={addComment}>
                <TextField
                  label="Your name"
                  autoComplete="name"
                  maxLength={80}
                  required
                  value={authorName}
                  onChange={(event) => setAuthorName(event.target.value)}
                />
                <TextareaField
                  label="Comment"
                  maxLength={5000}
                  required
                  rows={3}
                  value={commentText}
                  onChange={(event) => setCommentText(event.target.value)}
                />
                {commentError && <p className="shared-error" role="alert">{commentError}</p>}
                <Button type="submit" variant="primary" icon="send" loading={commenting}>Add comment</Button>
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
          {!canEdit && <p className="shared-view-note">You can view this document, but this link does not allow editing or comments.</p>}
        </>
      )}
      <footer className="shared-footer">Shared with ResearchMate</footer>
    </main>
  )
}
