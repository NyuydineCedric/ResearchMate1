import { useState } from 'react'
import Button from '../../components/ui/Button/Button'
import EmptyState from '../../components/ui/EmptyState/EmptyState'
import Panel from '../../components/ui/Panel/Panel'
import { Skeleton } from '../../components/ui/Spinner/Spinner'
import Tabs from '../../components/ui/Tabs/Tabs'
import { pluralize, relativeTime } from '../../utils/format'
import ResultsSummary from './ResultsSummary'
import './ResponsesPanel.css'

export default function ResponsesPanel({ questionnaire, responses, loading, onPreview, onExport, onAnalyze, analyzing, disabled }) {
  const [view, setView] = useState('summary')
  const count = responses.length

  return (
    <Panel
      className="responses-panel"
      title="Responses"
      description="Stored in this local database. This does not publish a public survey link."
      actions={
        <>
          <Button icon="file" onClick={onPreview} disabled={disabled || !questionnaire.items.length}>Preview and submit</Button>
          <Button icon="download" onClick={onExport} disabled={!count}>Export CSV</Button>
          <Button variant="primary" icon="analysis" onClick={onAnalyze} disabled={!count} loading={analyzing}>Analyse responses</Button>
        </>
      }
    >
      {disabled && <p className="responses-warning">You have unsaved changes. Save the questionnaire before collecting new responses so they match what you see here.</p>}
      {loading ? (
        <Skeleton height="8rem" />
      ) : !count ? (
        <EmptyState compact icon="questionnaire" title="No responses yet"
          message="Use Preview and submit to add responses yourself, for example while piloting the questions." />
      ) : (
        <>
          <Tabs label="Response views" value={view} onChange={setView} tabs={[{ id: 'summary', label: 'Summary' }, { id: 'list', label: 'Individual responses', count }]} />
          <div className="responses-body">
            {view === 'summary' ? (
              <ResultsSummary questionnaire={questionnaire} responses={responses} />
            ) : (
              <ul className="response-list">
                {responses.map((r, index) => (
                  <li key={r.id}>
                    <details>
                      <summary><strong>Response {count - index}</strong><span>{relativeTime(r.submittedAt)}</span></summary>
                      <dl>
                        {r.answers.map((a) => (
                          <div key={a.questionId}><dt>{a.prompt}</dt><dd>{a.answer || <em>No answer</em>}</dd></div>
                        ))}
                      </dl>
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className="responses-count">{pluralize(count, 'response')} collected</p>
        </>
      )}
    </Panel>
  )
}
