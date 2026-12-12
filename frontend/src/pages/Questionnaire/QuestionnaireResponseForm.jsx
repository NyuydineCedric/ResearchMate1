import { useState } from 'react'
import Button from '../../components/ui/Button/Button'
import { Input, Select, Textarea } from '../../components/ui/Field/Field'
import { CHOICE_TYPES, normalizeQuestionType } from './questionnaireModel'

const isVisible = (item, items, answers) => {
  if (!item.branch) return true
  const parent = items.find((question) => question.id === item.branch.questionId)
  if (!parent) return false
  if (!isVisible(parent, items, answers)) return false
  const value = answers[parent.id]
  return Array.isArray(value) ? value.includes(item.branch.equals) : value === item.branch.equals
}

export default function QuestionnaireResponseForm({
  questionnaire, onSubmit, onClose, submitLabel = 'Submit response', onSubmitted,
}) {
  const [answers, setAnswers] = useState({})
  const [respondent, setRespondent] = useState({ name: '', email: '' })
  const [consentAccepted, setConsentAccepted] = useState(false)
  const [missing, setMissing] = useState(new Set())
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const items = questionnaire.items ?? []
  const visibleItems = items.filter((item) => isVisible(item, items, answers))

  const setAnswer = (id, value) => {
    setAnswers((current) => ({ ...current, [id]: value }))
    setMissing((current) => { const next = new Set(current); next.delete(id); return next })
  }

  const submit = async (event) => {
    event.preventDefault()
    const unanswered = new Set(visibleItems.filter((item) => {
      const value = answers[item.id]
      return item.required && (!value || Array.isArray(value) && !value.length || typeof value === 'string' && !value.trim())
    }).map((item) => item.id))
    if (unanswered.size) {
      setMissing(unanswered)
      setError(`Answer the ${unanswered.size === 1 ? 'question' : 'questions'} marked required.`)
      return
    }
    if (questionnaire.consent && !consentAccepted) {
      setError('Review and accept the consent statement before submitting.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const visibleAnswers = Object.fromEntries(visibleItems.map((item) => [
        String(item.id),
        answers[item.id] ?? (normalizeQuestionType(item.type) === 'checkboxes' ? [] : ''),
      ]))
      const response = await onSubmit({
        answers: visibleAnswers,
        respondent,
        consentAccepted,
      })
      onSubmitted?.(response)
      onClose?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="response-form" onSubmit={submit} noValidate>
      {questionnaire.instructions && <div className="response-instructions">{questionnaire.instructions}</div>}
      {questionnaire.consent && (
        <section className="response-consent">
          <h3>Informed consent</h3>
          <p>{questionnaire.consent}</p>
          <label><input type="checkbox" checked={consentAccepted}
            onChange={(event) => setConsentAccepted(event.target.checked)} /> I have read and agree to participate.</label>
        </section>
      )}
      {!questionnaire.settings?.anonymous && (
        <section className="response-identity">
          <p>Your name and email are collected with your response, as indicated by the researcher.</p>
          <Input aria-label="Your name (optional)" autoComplete="name" maxLength={200}
            placeholder="Your name (optional)" value={respondent.name}
            onChange={(event) => setRespondent((current) => ({ ...current, name: event.target.value }))} />
          <Input aria-label="Your email (optional)" type="email" autoComplete="email" maxLength={254}
            placeholder="Your email (optional)" value={respondent.email}
            onChange={(event) => setRespondent((current) => ({ ...current, email: event.target.value }))} />
        </section>
      )}
      {visibleItems.map((item) => {
        const type = normalizeQuestionType(item.type)
        const selected = answers[item.id]
        const isChoice = CHOICE_TYPES.has(type) || type === 'yes_no'
        return (
          <fieldset key={item.id} className={`response-question${missing.has(item.id) ? ' is-missing' : ''}`}>
            <legend><span className="response-index">{items.indexOf(item) + 1}</span>{item.prompt}
              {item.required && <span className="response-required">Required</span>}</legend>
            {type === 'short_text' && (
              <Input maxLength={5000} aria-label={item.prompt} value={selected ?? ''}
                onChange={(event) => setAnswer(item.id, event.target.value)} />
            )}
            {type === 'long_text' && (
              <Textarea rows={5} maxLength={5000} aria-label={item.prompt} value={selected ?? ''}
                onChange={(event) => setAnswer(item.id, event.target.value)} />
            )}
            {type === 'date' && (
              <Input type="date" aria-label={item.prompt} value={selected ?? ''}
                onChange={(event) => setAnswer(item.id, event.target.value)} />
            )}
            {type === 'dropdown' && (
              <Select aria-label={item.prompt} value={selected ?? ''} onChange={(event) => setAnswer(item.id, event.target.value)}>
                <option value="">Select an answer</option>
                {item.options.map((option) => <option key={option} value={option}>{option}</option>)}
              </Select>
            )}
            {isChoice && type !== 'dropdown' && (
              <div className={`response-options${type === 'likert' || type === 'linear_scale' ? ' is-scale' : ''}`}>
                {item.options.map((option) => {
                  const checked = type === 'checkboxes'
                    ? (selected ?? []).includes(option)
                    : selected === option
                  return (
                    <label key={option} className={`response-option${checked ? ' is-selected' : ''}`}>
                      <input type={type === 'checkboxes' ? 'checkbox' : 'radio'}
                        name={`answer-${item.id}`} value={option} checked={checked}
                        onChange={(event) => {
                          if (type !== 'checkboxes') return setAnswer(item.id, option)
                          const current = selected ?? []
                          setAnswer(item.id, event.target.checked
                            ? [...current, option]
                            : current.filter((value) => value !== option))
                        }} />
                      <span>{option}</span>
                    </label>
                  )
                })}
              </div>
            )}
          </fieldset>
        )
      })}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="response-actions">
        {onClose && <Button onClick={onClose}>Close preview</Button>}
        <Button type="submit" variant="primary" loading={busy}>{submitLabel}</Button>
      </div>
    </form>
  )
}
