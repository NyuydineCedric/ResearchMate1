import { IconButton } from '../../components/ui/Button/Button'
import { Input, Select, Textarea, Toggle } from '../../components/ui/Field/Field'
import { QUESTION_TYPES, defaultOptionsFor } from './questionnaireModel'
import './QuestionEditor.css'

export default function QuestionEditor({ item, index, total, onChange, onMove, onDuplicate, onRemove }) {
  const changeType = (type) => {
    const wasText = item.type === 'text'
    onChange({ type, optionsText: type === 'text' ? '' : wasText || !item.optionsText.trim() ? defaultOptionsFor(type) : item.optionsText })
  }
  const scale = item.type === 'scale'

  return (
    <article className="question">
      <header className="question-head">
        <span className="question-number" aria-hidden="true">{index + 1}</span>
        <h3 className="sr-only">Question {index + 1}</h3>
        <Input className="question-prompt" aria-label={`Question ${index + 1} prompt`} value={item.prompt} maxLength={1000}
          placeholder="Write the question participants will see" onChange={(e) => onChange({ prompt: e.target.value })} />
        <div className="question-tools">
          <IconButton icon="chevronUp" size="sm" label={`Move question ${index + 1} up`} disabled={index === 0} onClick={() => onMove(-1)} />
          <IconButton icon="chevronDown" size="sm" label={`Move question ${index + 1} down`} disabled={index === total - 1} onClick={() => onMove(1)} />
          <IconButton icon="copy" size="sm" label={`Duplicate question ${index + 1}`} onClick={onDuplicate} />
          <IconButton icon="trash" size="sm" label={`Remove question ${index + 1}`} onClick={onRemove} />
        </div>
      </header>

      <div className="question-body">
        <div className="question-config">
          <label className="field-label" htmlFor={`type-${item.key}`}>Answer type</label>
          <Select id={`type-${item.key}`} value={item.type} onChange={(e) => changeType(e.target.value)}>
            {QUESTION_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </Select>
          <Toggle label="Required" checked={item.required} onChange={(required) => onChange({ required })} />
        </div>

        {item.type !== 'text' && (
          <div className="question-options">
            <label className="field-label" htmlFor={`opts-${item.key}`}>{scale ? 'Scale points' : 'Answer options'}</label>
            <Textarea id={`opts-${item.key}`} rows={Math.min(8, Math.max(3, item.optionsText.split('\n').length))} value={item.optionsText}
              onChange={(e) => onChange({ optionsText: e.target.value })} />
            <p className="field-hint">One per line, in the order participants will see them. At least two.</p>
          </div>
        )}
      </div>
    </article>
  )
}
