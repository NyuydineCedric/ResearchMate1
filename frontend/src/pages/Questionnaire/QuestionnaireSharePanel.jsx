import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { questionnairesApi } from '../../api'
import Button from '../../components/ui/Button/Button'
import { Input, Toggle } from '../../components/ui/Field/Field'
import Panel from '../../components/ui/Panel/Panel'
import { useToast } from '../../context/ToastContext'
import './QuestionnaireSharePanel.css'

export default function QuestionnaireSharePanel({ questionnaire }) {
  const toast = useToast()
  const [status, setStatus] = useState(null)
  const [passwordProtected, setPasswordProtected] = useState(false)
  const [password, setPassword] = useState('')
  const [link, setLink] = useState('')
  const [qr, setQr] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setStatus(null)
    questionnairesApi.shareInfo(questionnaire.id)
      .then((result) => {
        if (!active) return
        setStatus(result)
        setPasswordProtected(result.passwordProtected)
      })
      .catch((err) => { if (active) setError(err.message) })
    return () => { active = false }
  }, [questionnaire.id])

  useEffect(() => {
    if (!link) { setQr(''); return undefined }
    let active = true
    QRCode.toDataURL(link, { errorCorrectionLevel: 'M', margin: 2, width: 220 })
      .then((image) => { if (active) setQr(image) })
      .catch((err) => { if (active) setError(`Could not create the QR code: ${err.message}`) })
    return () => { active = false }
  }, [link])

  const generate = async () => {
    if (passwordProtected && password.length < 8) {
      setError('Use a password with at least 8 characters.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const result = await questionnairesApi.createShare(questionnaire.id, {
        passwordProtected,
        password: passwordProtected ? password : '',
      })
      const publicLink = `${window.location.origin}/survey/${encodeURIComponent(result.token)}`
      setLink(publicLink)
      setPassword('')
      setStatus({ enabled: true, passwordProtected: result.passwordProtected })
      toast.success('Public response link is ready.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const revoke = async () => {
    setBusy(true)
    setError('')
    try {
      await questionnairesApi.revokeShare(questionnaire.id)
      setLink('')
      setStatus({ enabled: false, passwordProtected: false })
      setPasswordProtected(false)
      toast.success('Public response link revoked.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      toast.success('Questionnaire link copied.')
    } catch {
      setError('Your browser blocked copying. Select and copy the link manually.')
    }
  }

  return (
    <Panel className="questionnaire-share" title="Distribute questionnaire"
      description="Participants can respond without ResearchMate accounts. Responses stay private to this project workspace.">
      {status?.enabled && !link && (
        <p className="q-share-notice">
          A public link is active{status.passwordProtected ? ' and password-protected' : ''}. The secret link is not stored in recoverable form. Generate a replacement to copy or show its QR code; this invalidates the previous link.
        </p>
      )}
      <div className="q-share-options">
        <Toggle label="Password protect" description="Participants must enter this password before viewing questions."
          checked={passwordProtected} onChange={setPasswordProtected} />
        {passwordProtected && (
          <Input type="password" autoComplete="new-password" value={password}
            aria-label="Questionnaire access password" placeholder="At least 8 characters"
            maxLength={200} onChange={(event) => setPassword(event.target.value)} />
        )}
        <div className="q-share-actions">
          <Button variant="primary" icon="link" loading={busy} onClick={generate}>
            {status?.enabled ? 'Generate replacement link' : 'Create public link'}
          </Button>
          {status?.enabled && <Button variant="ghost" loading={busy} onClick={revoke}>Revoke link</Button>}
        </div>
      </div>
      {link && (
        <div className="q-share-result">
          <label className="field-label" htmlFor={`public-link-${questionnaire.id}`}>Participant link</label>
          <div className="q-share-link-row">
            <Input id={`public-link-${questionnaire.id}`} value={link} readOnly onFocus={(event) => event.target.select()} />
            <Button icon="copy" onClick={copy}>Copy link</Button>
          </div>
          {qr && <figure className="q-share-qr"><img src={qr} alt="QR code for the public questionnaire link" /><figcaption>Scan to open the questionnaire</figcaption></figure>}
        </div>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
    </Panel>
  )
}
