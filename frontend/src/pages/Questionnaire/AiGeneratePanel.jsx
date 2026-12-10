import { useState } from 'react'
import { questionnairesApi } from '../../api'
import Button from '../../components/ui/Button/Button'
import { SelectField, TextareaField } from '../../components/ui/Field/Field'
import Icon from '../../components/ui/Icon/Icon'
import './AiGeneratePanel.css'

const COUNTS = [5, 8, 10, 12, 15, 20]

export default function AiGeneratePanel({ projectId, onGenerated }) {
  const [topic, setTopic] = useState('')
  const [count, setCount] = useState(8)
  const [style, setStyle] = useState('mixed')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const generate = async () => {
    if (!topic.trim()) { setError('Describe your topic or research objective first.'); return }
    setBusy(true)
    setError('')
    try {
      const draft = await questionnairesApi.generate({ topic, questionCount: count, questionStyle: style, projectId })
      onGenerated(draft)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="ai-panel" aria-label="Generate questions with AI">
      <div className="ai-panel-head">
        <span className="ai-panel-icon"><Icon name="assistant" size={18} /></span>
        <div>
          <h3>Draft questions with AI</h3>
          <p>Describe what you want to find out. Nothing is saved until you review the questions and choose Save.</p>
        </div>
      </div>
      <TextareaField label="Topic or research objective" rows={3} maxLength={1500} value={topic} onChange={(e) => setTopic(e.target.value)}
        placeholder="e.g. How do study habits relate to university students’ wellbeing?" />
      <div className="ai-panel-row">
        <SelectField label="Number of questions" value={count} onChange={(e) => setCount(Number(e.target.value))}>
          {COUNTS.map((c) => <option key={c} value={c}>{c}</option>)}
        </SelectField>
        <SelectField label="Question type" value={style} onChange={(e) => setStyle(e.target.value)}>
          <option value="mixed">A mix of types</option>
          <option value="text">Short text</option>
          <option value="multiple-choice">Multiple choice</option>
          <option value="scale">Likert scale</option>
        </SelectField>
        <Button variant="primary" icon="assistant" onClick={generate} loading={busy}>Generate questions</Button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
    </section>
  )
}
