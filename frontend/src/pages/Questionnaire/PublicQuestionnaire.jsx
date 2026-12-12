import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { publicQuestionnairesApi } from '../../api'
import Button from '../../components/ui/Button/Button'
import { Input } from '../../components/ui/Field/Field'
import { ErrorMessage, Skeleton } from '../../components/ui/Spinner/Spinner'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import QuestionnaireResponseForm from './QuestionnaireResponseForm'
import './PublicQuestionnaire.css'

export default function PublicQuestionnaire() {
  const { token } = useParams()
  const [questionnaire, setQuestionnaire] = useState(null)
  const [requiresPassword, setRequiresPassword] = useState(false)
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [completed, setCompleted] = useState(false)
  const [error, setError] = useState('')

  useDocumentTitle(questionnaire?.title ?? 'Questionnaire')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await publicQuestionnairesApi.get(token)
      setRequiresPassword(Boolean(result.requiresPassword))
      setQuestionnaire(result.questionnaire ?? null)
    } catch (err) {
      setError(err.message)
      setQuestionnaire(null)
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => { load() }, [load])

  const unlock = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await publicQuestionnairesApi.unlock(token, password)
      setPassword('')
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const submit = async (payload) => {
    const result = await publicQuestionnairesApi.submit(token, payload)
    setCompleted(true)
    return result
  }

  return (
    <main className="public-questionnaire">
      <header className="public-questionnaire-brand">
        <span className="public-questionnaire-mark" aria-hidden="true">R</span>
        <span>ResearchMate</span>
        <span className="public-questionnaire-secure">Private research response</span>
      </header>
      {loading ? <Skeleton height="22rem" /> : error && !questionnaire ? (
        <div className="public-questionnaire-state"><ErrorMessage onRetry={load}>{error}</ErrorMessage></div>
      ) : completed ? (
        <section className="public-questionnaire-card public-questionnaire-complete" role="status">
          <div className="public-questionnaire-check" aria-hidden="true">Done</div>
          <h1>Thank you for participating</h1>
          <p>Your response has been recorded. You can close this page.</p>
        </section>
      ) : requiresPassword ? (
        <section className="public-questionnaire-card">
          <h1>Password required</h1>
          <p>The researcher protected this questionnaire. Enter the password they provided to continue.</p>
          <form onSubmit={unlock}>
            <Input autoFocus type="password" autoComplete="current-password" maxLength={200}
              aria-label="Questionnaire password" value={password}
              onChange={(event) => setPassword(event.target.value)} />
            {error && <p className="form-error" role="alert">{error}</p>}
            <Button type="submit" variant="primary" loading={busy} disabled={!password}>Continue</Button>
          </form>
        </section>
      ) : questionnaire ? (
        <section className="public-questionnaire-card">
          <h1>{questionnaire.title}</h1>
          <p className="public-questionnaire-meta">No ResearchMate account is needed to respond.</p>
          {questionnaire.closed ? (
            <div className="public-questionnaire-closed" role="status">This questionnaire is no longer accepting responses.</div>
          ) : (
            <QuestionnaireResponseForm
              questionnaire={questionnaire}
              onSubmit={submit}
              submitLabel="Submit response"
            />
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
        </section>
      ) : null}
      <footer className="public-questionnaire-footer">Responses are collected by the researcher and are not public.</footer>
    </main>
  )
}
