import { useMemo, useState } from 'react'
import { datasetsApi } from '../../api'
import Button from '../../components/ui/Button/Button'
import { SelectField } from '../../components/ui/Field/Field'
import { downloadFile, safeFileName } from '../../utils/download'
import { toCsv } from '../../utils/csv'
import DataTable from './DataTable'
import './AdvancedAnalysisTab.css'

const METHODS = [
  ['correlation', 'Correlation'],
  ['crosstab', 'Cross-tabulation & chi-square'],
  ['compare', 'Compare groups'],
  ['regression', 'Linear regression'],
  ['forecast', 'Trend and forecast'],
  ['qualitative', 'Text themes'],
  ['cluster', 'Cluster numeric data'],
  ['classification', 'Classification baseline'],
]

function ColumnChecklist({ label, columns, selected, onChange }) {
  const toggle = (name) => {
    onChange(selected.includes(name) ? selected.filter((item) => item !== name) : [...selected, name])
  }
  return (
    <fieldset className="analysis-checklist">
      <legend>{label}</legend>
      {columns.map((column) => (
        <label key={column.name}>
          <input type="checkbox" checked={selected.includes(column.name)} disabled={!selected.includes(column.name) && selected.length >= 10} onChange={() => toggle(column.name)} />
          <span>{column.name}</span>
        </label>
      ))}
    </fieldset>
  )
}

function display(value) {
  return typeof value === 'number' ? new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 }).format(value) : value
}

export default function AdvancedAnalysisTab({ dataset }) {
  const numeric = useMemo(() => dataset.columnStats.filter((item) => item.kind === 'numeric'), [dataset])
  const allColumns = dataset.columnStats
  const [method, setMethod] = useState('correlation')
  const [first, setFirst] = useState('')
  const [second, setSecond] = useState('')
  const [outcome, setOutcome] = useState('')
  const [group, setGroup] = useState('')
  const [predictors, setPredictors] = useState([])
  const [clusters, setClusters] = useState(3)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const numericPair = (preferred) => {
    const available = numeric.map((item) => item.name)
    if (available.includes(preferred)) return preferred
    return available[0] ?? ''
  }
  const columnPair = (preferred, avoid) => {
    const available = allColumns.map((item) => item.name)
    if (available.includes(preferred) && preferred !== avoid) return preferred
    return available.find((name) => name !== avoid) ?? ''
  }
  const firstNumeric = numericPair(first)
  const secondNumeric = numericPair(second) === firstNumeric
    ? numeric.find((item) => item.name !== firstNumeric)?.name ?? ''
    : numericPair(second)
  const firstColumn = columnPair(first, '')
  const secondColumn = columnPair(second, firstColumn)
  const selectedOutcome = numericPair(outcome)
  const selectedGroup = columnPair(group, selectedOutcome)
  const selectedPredictors = predictors.filter((item) => numeric.some((column) => column.name === item))
  const classifierTarget = columnPair(outcome, '')
  const firstRegressionPredictor = numeric.find((item) => item.name !== selectedOutcome)?.name ?? ''
  const firstClassificationPredictor = numeric.find((item) => item.name !== classifierTarget)?.name ?? ''
  const regressionPredictors = selectedPredictors.filter((item) => item !== selectedOutcome)
  const classificationPredictors = selectedPredictors.filter((item) => item !== classifierTarget)

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setResult(null)
    let payload
    if (method === 'correlation') payload = { type: method, columns: [firstNumeric, secondNumeric] }
    else if (method === 'crosstab') payload = { type: method, columns: [firstColumn, secondColumn] }
    else if (method === 'compare') payload = { type: method, outcome: selectedOutcome, group: selectedGroup }
    else if (method === 'regression') payload = {
      type: method, outcome: selectedOutcome,
      predictors: regressionPredictors.length ? regressionPredictors : [firstRegressionPredictor],
    }
    else if (method === 'forecast') payload = { type: method, column: selectedOutcome }
    else if (method === 'qualitative') payload = { type: method, column: firstColumn }
    else if (method === 'cluster') payload = {
      type: method, columns: selectedPredictors.length ? selectedPredictors : numeric.slice(0, 2).map((item) => item.name),
      clusters: Number(clusters),
    }
    else payload = {
      type: method, target: classifierTarget,
      predictors: classificationPredictors.length ? classificationPredictors : [firstClassificationPredictor],
    }

    try {
      setResult(await datasetsApi.analyze(dataset.id, payload))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const needsNumericPair = method === 'correlation'
  const needsPair = method === 'crosstab'
  const needsGroup = method === 'compare'
  const needsPredictors = method === 'regression' || method === 'cluster' || method === 'classification'
  const needsOutcome = method === 'compare' || method === 'regression' || method === 'forecast'
  const needsColumn = method === 'qualitative'

  const downloadResult = () => {
    if (!result) return
    const rows = [
      ['Analysis', result.title],
      ['Summary', result.summary],
      [],
      ['Metric', 'Value'],
      ...result.metrics.map((metric) => [metric.label, metric.value]),
    ]
    for (const table of result.tables) {
      rows.push([], [table.title], table.columns, ...table.rows)
    }
    const base = safeFileName(dataset.sourceName.replace(/\.[^.]+$/, ''), 'dataset')
    downloadFile(`${base}-${method}-results.csv`, toCsv(rows), 'text/csv')
  }

  return (
    <div className="advanced-analysis">
      <p className="analysis-intro">Choose a method and variables to run a focused analysis. Results are exploratory; review assumptions before using them in a report.</p>
      <form className="advanced-analysis-form" onSubmit={submit}>
        <SelectField label="Analysis method" value={method} onChange={(event) => { setMethod(event.target.value); setResult(null) }}>
          {METHODS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </SelectField>

        {needsNumericPair && <>
          <SelectField label="First numeric variable" value={firstNumeric} onChange={(event) => setFirst(event.target.value)}>
            {numeric.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
          </SelectField>
          <SelectField label="Second numeric variable" value={secondNumeric} onChange={(event) => setSecond(event.target.value)}>
            {numeric.filter((item) => item.name !== firstNumeric).map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
          </SelectField>
        </>}

        {needsPair && <>
          <SelectField label="Row categories" value={firstColumn} onChange={(event) => setFirst(event.target.value)}>
            {allColumns.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
          </SelectField>
          <SelectField label="Column categories" value={secondColumn} onChange={(event) => setSecond(event.target.value)}>
            {allColumns.filter((item) => item.name !== firstColumn).map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
          </SelectField>
        </>}

        {needsOutcome && (
          <SelectField label={method === 'forecast' ? 'Numeric series' : 'Numeric outcome'} value={selectedOutcome} onChange={(event) => setOutcome(event.target.value)}>
            {numeric.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
          </SelectField>
        )}

        {needsGroup && (
          <SelectField label="Grouping variable" value={selectedGroup} onChange={(event) => setGroup(event.target.value)}>
            {allColumns.filter((item) => item.name !== selectedOutcome).map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
          </SelectField>
        )}

        {needsColumn && (
          <SelectField label="Text variable" value={firstColumn} onChange={(event) => setFirst(event.target.value)}>
            {allColumns.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
          </SelectField>
        )}

        {(method === 'regression' || method === 'classification') && (
          <ColumnChecklist
            label={method === 'classification' ? 'Numeric predictors' : 'Numeric predictors (select one or more)'}
            columns={numeric.filter((item) => item.name !== (method === 'classification' ? classifierTarget : selectedOutcome))}
            selected={method === 'classification' ? classificationPredictors : regressionPredictors}
            onChange={setPredictors}
          />
        )}
        {method === 'classification' && (
          <SelectField label="Target / class variable" value={classifierTarget} onChange={(event) => setOutcome(event.target.value)}>
            {allColumns.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
          </SelectField>
        )}
        {method === 'cluster' && <>
          <ColumnChecklist label="Numeric variables (choose at least two)" columns={numeric} selected={selectedPredictors} onChange={setPredictors} />
          <SelectField label="Number of clusters" value={clusters} onChange={(event) => setClusters(event.target.value)}>
            {[2, 3, 4, 5, 6, 7, 8].map((value) => <option key={value} value={value}>{value}</option>)}
          </SelectField>
        </>}
        <div className="advanced-analysis-actions">
          <Button type="submit" variant="primary" icon="analysis" loading={busy} disabled={
            (needsNumericPair && (numeric.length < 2 || !firstNumeric || !secondNumeric))
            || (needsPair && allColumns.length < 2)
            || (needsOutcome && numeric.length === 0)
            || (needsPredictors && numeric.length === 0)
            || (method === 'regression' && numeric.length < 2)
            || (method === 'cluster' && numeric.length < 2)
            || (method === 'classification' && !firstClassificationPredictor)
          }>Run analysis</Button>
        </div>
      </form>

      {error && <p className="form-error" role="alert">{error}</p>}
      {result && (
        <section className="advanced-analysis-result" aria-live="polite">
          <h3>{result.title}</h3>
          <p>{result.summary}</p>
          <dl className="analysis-result-metrics">
            {result.metrics.map((metric) => (
              <div key={metric.label}><dt>{metric.label}</dt><dd>{display(metric.value) ?? 'Not available'}</dd></div>
            ))}
          </dl>
          {result.tables.map((table) => (
            <section key={table.title} className="analysis-result-table">
              <h4>{table.title}</h4>
              <DataTable caption={table.title} columns={table.columns} rows={table.rows.map((row) => row.map(display))} />
            </section>
          ))}
          <Button icon="download" onClick={downloadResult}>Download analysis result CSV</Button>
        </section>
      )}
    </div>
  )
}
