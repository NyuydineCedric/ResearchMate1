import { useState } from 'react'
import { questionnairesApi } from '../../api'
import Button from '../../components/ui/Button/Button'
import Modal from '../../components/ui/Modal/Modal'
import { Textarea } from '../../components/ui/Field/Field'
import './ResponseFormModal.css'

export default function ResponseFormModal({ open, questionnaire, onClose, onSubmitted }) {
  return (
    <Modal open={open} onClose={onClose} size="lg" title={questionnaire?.title ?? 'Questionnaire'}
      description="This is what a participant sees. Submitting stores one response in your local database.">
      {questionnaire && <ResponseForm questionnaire={questionnaire} onClose={onClose} onSubmitted={onSubmitted} />}
    </Modal>
  )
}

function ResponseForm({ questionnaire, onClose, onSubmitted }) {
  const [answers, setAnswers] = useState({})
  const [missing, setMissing] = useState(new Set())
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const setAnswer = (id, value) => {
    setAnswers((current) => ({ ...current, [id]: value }))
    setMissing((current) => { const next = new Set(current); next.delete(id); return next })
  }

  const submit = async (event) => {
    event.preventDefault()
    const unanswered = new Set(questionnaire.items.filter((i) => i.required && !(answers[i.id] ?? '').trim()).map((i) => i.id))
    if (unanswered.size) {
      setMissing(unanswered)
      setError(`Answer the ${unanswered.size === 1 ? 'question' : 'questions'} marked required.`)
      return
    }
    setBusy(true)
    setError('')
    try {
      const payload = Object.fromEntries(Object.entries(answers).map(([id, value]) => [String(id), value]))
      const result = await questionnairesApi.submitResponse(questionnaire.id, payload)
      onSubmitted(result.responseCount)
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="response-form" onSubmit={submit} noValidate>
      {questionnaire.items.map((item, index) => (
        <fieldset key={item.id} className={`response-question${missing.has(item.id) ? ' is-missing' : ''}`}>
          <legend><span className="response-index">{index + 1}</span>{item.prompt}{item.required && <span className="response-required">Required</span>}</legend>
          {item.type === 'text' ? (
            <Textarea rows={3} maxLength={5000} aria-label={item.prompt} value={answers[item.id] ?? ''} onChange={(e) => setAnswer(item.id, e.target.value)} />
          ) : (
            <div className={`response-options${item.type === 'scale' ? ' is-scale' : ''}`}>
              {item.options.map((option) => (
                <label key={option} className={`response-option${answers[item.id] === option ? ' is-selected' : ''}`}>
                  <input type="radio" name={`answer-${item.id}`} value={option} checked={answers[item.id] === option} onChange={() => setAnswer(item.id, option)} />
                  <span>{option}</span>
                </label>
              ))}
            </div>
          )}
        </fieldset>
      ))}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="response-actions">
        <Button onClick={onClose}>Close preview</Button>
        <Button type="submit" variant="primary" loading={busy}>Submit response</Button>
      </div>
    </form>
  )
}
