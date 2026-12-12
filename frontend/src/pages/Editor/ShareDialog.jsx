import { useEffect, useState } from 'react'
import { documentsApi } from '../../api'
import Button from '../../components/ui/Button/Button'
import { SelectField } from '../../components/ui/Field/Field'
import Modal from '../../components/ui/Modal/Modal'
import './ShareDialog.css'

export default function ShareDialog({ open, onClose, documentId, documentTitle }) {
  const [access, setAccess] = useState({ enabled: false, permission: 'view' })
  const [permission, setPermission] = useState('view')
  const [comments, setComments] = useState([])
  const [token, setToken] = useState('')
  const [loading, setLoading] = useState(false)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open || !documentId) return undefined
    let active = true
    setLoading(true)
    setError('')
    setToken('')
    Promise.all([
      documentsApi.shareInfo(documentId),
      documentsApi.comments(documentId),
    ])
      .then(([share, nextComments]) => {
        if (!active) return
        setAccess(share)
        setPermission(share.permission)
        setComments(nextComments)
      })
      .catch((cause) => {
        if (active) setError(cause.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [open, documentId])

  useEffect(() => {
    if (!open || !documentId) return undefined
    let active = true
    const refreshReviews = async () => {
      try {
        const nextComments = await documentsApi.comments(documentId)
        if (!active) return
        setComments(nextComments)
      } catch (cause) {
        if (active) setError(cause.message)
      }
    }
    const timer = window.setInterval(refreshReviews, 10000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [open, documentId])

  const createLink = async () => {
    setWorking(true)
    setError('')
    try {
      const result = await documentsApi.createShare(documentId, permission)
      setToken(result.token)
      setAccess({ enabled: true, permission: result.permission })
      setCopied(false)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setWorking(false)
    }
  }

  const updateAccess = async () => {
    setWorking(true)
    setError('')
    try {
      const result = await documentsApi.updateShare(documentId, permission)
      setAccess((current) => ({ ...current, permission: result.permission }))
    } catch (cause) {
      setError(cause.message)
    } finally {
      setWorking(false)
    }
  }

  const revokeLink = async () => {
    setWorking(true)
    setError('')
    try {
      await documentsApi.revokeShare(documentId)
      setAccess({ enabled: false, permission })
      setToken('')
    } catch (cause) {
      setError(cause.message)
    } finally {
      setWorking(false)
    }
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/share/${token}`)
      setCopied(true)
      setError('')
    } catch {
      setError('Your browser blocked copying. Select and copy the link instead.')
    }
  }

  const link = token ? `${window.location.origin}/share/${token}` : ''

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Share document"
      description={`Choose who can access “${documentTitle || 'Untitled document'}”. Anyone with the link can open it without a ResearchMate account.`}
      size="md"
      className="share-dialog"
    >
      {loading ? <p className="share-dialog-status">Loading sharing settings…</p> : (
        <>
          <SelectField
            label="Link access"
            value={permission}
            onChange={(event) => setPermission(event.target.value)}
            hint="View only prevents edits and comments. Edit access lets reviewers edit and comment."
          >
            <option value="view">Anyone with the link can view</option>
            <option value="edit">Anyone with the link can edit and comment</option>
          </SelectField>

          {access.enabled && (
            <p className="share-dialog-status" role="status">
              Sharing is on — current link allows {access.permission === 'edit' ? 'editing and commenting' : 'viewing'}.
            </p>
          )}

          {token && (
            <div className="share-link-row">
              <input aria-label="Share link" className="control" readOnly value={link} onFocus={(event) => event.target.select()} />
              <Button onClick={copyLink} disabled={permission !== access.permission}>
                {copied ? 'Copied' : 'Copy link'}
              </Button>
            </div>
          )}

          {error && <p className="share-dialog-error" role="alert">{error}</p>}

          <div className="share-dialog-actions">
            {access.enabled && permission !== access.permission && (
              <Button onClick={updateAccess} loading={working}>Update access</Button>
            )}
            {!access.enabled && (
              <Button variant="primary" onClick={createLink} loading={working}>Create link</Button>
            )}
            {access.enabled && (
              <Button variant="danger" onClick={revokeLink} loading={working}>Revoke link</Button>
            )}
          </div>

          {access.enabled && !token && (
            <p className="share-dialog-note">The existing link remains active, but is not shown again here. Revoke it before creating a replacement link.</p>
          )}

          <section className="share-comments" aria-labelledby="share-comments-title">
            <h3 id="share-comments-title">Reviewer comments ({comments.length})</h3>
            {comments.length ? comments.map((comment) => (
              <article className="share-comment" key={comment.id}>
                <header><strong>{comment.authorName}</strong><time>{new Date(comment.createdAt).toLocaleString()}</time></header>
                <p>{comment.content}</p>
              </article>
            )) : <p className="share-dialog-note">Comments from editors will appear here.</p>}
          </section>
        </>
      )}
    </Modal>
  )
}
