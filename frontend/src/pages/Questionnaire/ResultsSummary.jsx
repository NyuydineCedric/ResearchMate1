import { formatNumber } from '../../utils/format'
import './ResultsSummary.css'

/** Per-question summary: option counts with bars for choice/scale, latest answers for text. */
export default function ResultsSummary({ questionnaire, responses }) {
  return (
    <div className="results">
      {questionnaire.items.map((item, index) => {
        const answers = responses
          .map((r) => r.answers.find((a) => a.prompt === item.prompt && a.type === item.type)?.answer)
          .filter((a) => a)
        const total = answers.length
        return (
          <section key={item.id} className="result">
            <h4><span>{index + 1}</span>{item.prompt}</h4>
            <p className="result-meta">{total} of {responses.length} answered</p>
            {item.type === 'text' ? (
              total ? (
                <ul className="result-text">{answers.slice(0, 5).map((a, i) => <li key={i}>{a}</li>)}{total > 5 && <li className="result-more">and {total - 5} more in the response list</li>}</ul>
              ) : null
            ) : (
              <ul className="result-bars">
                {item.options.map((option) => {
                  const count = answers.filter((a) => a === option).length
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
            )}
          </section>
        )
      })}
    </div>
  )
}
