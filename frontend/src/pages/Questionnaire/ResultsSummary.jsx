import { formatNumber } from '../../utils/format'
import { CHOICE_TYPES, normalizeQuestionType } from './questionnaireModel'
import './ResultsSummary.css'

/** Per-question summary: option counts with bars for choice/scale, latest answers for text. */
export default function ResultsSummary({ questionnaire, responses }) {
  return (
    <div className="results">
      {questionnaire.items.map((item, index) => {
        const versions = responses
          .map((r) => r.answers.find((a) => a.questionId === item.id))
          .filter(Boolean)
        const answers = versions
          .filter((answer) => answer.prompt === item.prompt && answer.type === item.type)
          .map((answer) => answer.answer)
          .filter((a) => a)
        const total = answers.length
        const earlierVersionCount = versions.length - total
        const type = normalizeQuestionType(item.type)
        const distributions = type === 'checkboxes'
          ? answers.flat()
          : answers
        return (
          <section key={item.id} className="result">
            <h4><span>{index + 1}</span>{item.prompt}</h4>
            <p className="result-meta">
              {total} of {responses.length} answered
              {earlierVersionCount > 0 && <span>{earlierVersionCount} earlier-version answer(s) remain in individual responses and the dataset.</span>}
              {item.demographic && <span className="result-demographic">Demographic summary</span>}
              {item.objective && <span>Objective: {item.objective}</span>}
              {item.variable && <span>Variable: {item.variable}</span>}
            </p>
            {type === 'short_text' || type === 'long_text' || type === 'date' ? (
              total ? (
                <ul className="result-text">{answers.slice(0, 5).map((a, i) => <li key={i}>{a}</li>)}{total > 5 && <li className="result-more">and {total - 5} more in the response list</li>}</ul>
              ) : null
            ) : CHOICE_TYPES.has(type) || type === 'yes_no' ? (
              <ul className="result-bars">
                {item.options.map((option) => {
                  const count = type === 'checkboxes'
                    ? answers.filter((answer) => answer.includes(option)).length
                    : distributions.filter((answer) => answer === option).length
                  const pct = total ? (count / total) * 100 : 0
                  return (
                    <li key={option}>
                      <span className="result-label">{option}</span>
                      <span className="result-track"><span style={{ width: `${pct}%` }} /></span>
                      <span className="result-value">{count} <small>{formatNumber(pct, 0)}%</small></span>
                    </li>
                  )
                })}
              </ul>
            ) : null}
          </section>
        )
      })}
    </div>
  )
}
