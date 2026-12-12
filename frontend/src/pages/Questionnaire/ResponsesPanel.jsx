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
      description="Track participant submissions, review individual answers, and reuse the live dataset in Analysis."
      actions={
        <>
          <Button icon="file" onClick={onPreview} disabled={disabled || !questionnaire.items.length}>Preview and submit</Button>
          <Button icon="download" onClick={() => onExport('csv')} disabled={!count || analyzing} loading={analyzing}>CSV</Button>
          <Button icon="download" onClick={() => onExport('xlsx')} disabled={!count || analyzing}>Excel</Button>
          <Button icon="file" onClick={() => onExport('pdf')} disabled={!count || analyzing}>PDF report</Button>
          <Button variant="primary" icon="analysis" onClick={onAnalyze} disabled={!count || analyzing} loading={analyzing}>Analyse responses</Button>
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
                      {(r.respondentName || r.respondentEmail) && (
                        <p className="response-identity-summary">
                          {r.respondentName || 'Name not supplied'}{r.respondentEmail ? ` · ${r.respondentEmail}` : ''}
                        </p>
                      )}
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
