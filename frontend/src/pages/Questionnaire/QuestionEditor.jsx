import { IconButton } from '../../components/ui/Button/Button'
import { Input, Select, Textarea, Toggle } from '../../components/ui/Field/Field'
import { CHOICE_TYPES, QUESTION_TYPES, defaultOptionsFor } from './questionnaireModel'
import './QuestionEditor.css'

export default function QuestionEditor({
  item, index, total, previousItems, onChange, onMove, onDrop, onDragStart, onDuplicate, onRemove,
}) {
  const changeType = (type) => {
    const hadOptions = CHOICE_TYPES.has(item.type) || item.type === 'yes_no'
    const hasOptions = CHOICE_TYPES.has(type) || type === 'yes_no'
    onChange({
      type,
      optionsText: type === 'yes_no'
        ? defaultOptionsFor(type)
        : !hasOptions ? '' : !hadOptions || !item.optionsText.trim() ? defaultOptionsFor(type) : item.optionsText,
    })
  }
  const choice = CHOICE_TYPES.has(item.type) || item.type === 'yes_no'
  const selectedParent = previousItems.find((question) => question.key === item.branchKey)

  return (
    <article className="question" onDragOver={(event) => event.preventDefault()} onDrop={() => onDrop(item.key)}>
      <header className="question-head">
        <span className="question-drag" draggable
          onDragStart={(event) => {
            event.dataTransfer.effectAllowed = 'move'
            event.dataTransfer.setData('text/plain', item.key)
            onDragStart(item.key)
          }}
          title="Drag to reorder" aria-label="Drag to reorder question">::</span>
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

        {choice && (
          <div className="question-options">
            <label className="field-label" htmlFor={`opts-${item.key}`}>{item.type === 'likert' || item.type === 'linear_scale' ? 'Scale points' : 'Answer options'}</label>
            <Textarea id={`opts-${item.key}`} rows={Math.min(8, Math.max(3, item.optionsText.split('\n').length))} value={item.optionsText}
              disabled={item.type === 'yes_no'}
              onChange={(e) => onChange({ optionsText: e.target.value })} />
            <p className="field-hint">{item.type === 'yes_no' ? 'Participants choose Yes or No.' : 'One per line, in the order participants will see them. At least two.'}</p>
          </div>
        )}
        <div className="question-mapping">
          <Input aria-label={`Question ${index + 1} research objective`} value={item.objective}
            maxLength={500} placeholder="Research objective (optional)"
            onChange={(event) => onChange({ objective: event.target.value })} />
          <Input aria-label={`Question ${index + 1} variable`} value={item.variable}
            maxLength={300} placeholder="Variable (optional)"
            onChange={(event) => onChange({ variable: event.target.value })} />
          <Toggle label="Demographic question" checked={item.demographic}
            onChange={(demographic) => onChange({ demographic })} />
        </div>
        {previousItems.length > 0 && (
          <div className="question-branch">
            <label className="field-label" htmlFor={`branch-${item.key}`}>Conditional display</label>
            <Select id={`branch-${item.key}`} value={item.branchKey ?? ''}
              onChange={(event) => onChange({
                branchKey: event.target.value || null,
                branchEquals: event.target.value ? item.branchEquals : '',
              })}>
              <option value="">Always show</option>
              {previousItems.map((question, questionIndex) => (
                <option key={question.key} value={question.key}>Show after question {questionIndex + 1}</option>
              ))}
            </Select>
            {item.branchKey && (selectedParent?.optionsText.trim() ? (
              <Select aria-label={`Show question ${index + 1} when previous answer equals`}
                value={item.branchEquals} onChange={(event) => onChange({ branchEquals: event.target.value })}>
                <option value="">Choose the triggering response</option>
                {selectedParent.optionsText.split('\n').map((option) => option.trim()).filter(Boolean)
                  .map((option) => <option key={option} value={option}>{option}</option>)}
              </Select>
            ) : (
              <Input aria-label={`Show question ${index + 1} when previous answer equals`}
                value={item.branchEquals} maxLength={300} placeholder="Trigger answer"
                onChange={(event) => onChange({ branchEquals: event.target.value })} />
            ))}
            <p className="field-hint">This question appears only when the earlier answer matches.</p>
          </div>
        )}
      </div>
    </article>
  )
}
