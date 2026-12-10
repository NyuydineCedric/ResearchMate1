import { formatNumber } from '../../utils/format'
import DataTable from './DataTable'
import './VariablesTab.css'

export default function VariablesTab({ dataset }) {
  const rows = dataset.columnStats.map((s) => {
    const numeric = s.kind === 'numeric'
    const dash = '—'
    return [
      s.name,
      <span key="t" className={`type-chip type-${s.kind}`}>{numeric ? 'Numeric' : 'Categorical'}</span>,
      s.nonMissing,
      s.missing,
      numeric ? formatNumber(s.mean) : dash,
      numeric ? formatNumber(s.median) : dash,
      numeric ? formatNumber(s.standardDeviation ?? undefined) : dash,
      numeric ? formatNumber(s.min) : dash,
      numeric ? formatNumber(s.max) : dash,
      numeric ? dash : s.frequencies?.[0]?.value ?? dash,
    ]
  })
  return (
    <div>
      <p className="variables-note">{dataset.columnStats.length} variables. Statistics are calculated from every row, not just the preview.</p>
      <DataTable caption="Descriptive statistics"
        columns={['Variable', 'Type', 'Valid', 'Missing', 'Mean', 'Median', 'Std. dev.', 'Min', 'Max', 'Top category']}
        numericColumns={[2, 3, 4, 5, 6, 7, 8]} rows={rows} />
    </div>
  )
}
