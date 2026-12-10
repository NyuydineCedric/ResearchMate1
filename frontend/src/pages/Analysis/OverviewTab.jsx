import { useState } from 'react'
import { SelectField } from '../../components/ui/Field/Field'
import Button from '../../components/ui/Button/Button'
import Icon from '../../components/ui/Icon/Icon'
import { formatNumber } from '../../utils/format'
import DistributionChart from './DistributionChart'
import './OverviewTab.css'

export default function OverviewTab({ dataset, onOpenQuality }) {
  const initial = dataset.columnStats.find((s) => s.kind === 'numeric') ?? dataset.columnStats[0]
  const [selected, setSelected] = useState(initial?.name)
  const variable = dataset.columnStats.find((s) => s.name === selected) ?? initial

  const missingCells = dataset.columnStats.reduce((total, s) => total + s.missing, 0)
  const totalCells = dataset.rowCount * dataset.columnCount
  const missingPct = totalCells ? (missingCells / totalCells) * 100 : 0

  const summary = [
    { label: 'Observations', value: dataset.rowCount.toLocaleString() },
    { label: 'Variables', value: dataset.columnCount.toLocaleString() },
    { label: 'Missing cells', value: missingCells.toLocaleString(), note: `${formatNumber(missingPct, 1)}%` },
    { label: 'Duplicate rows', value: dataset.duplicateRows.toLocaleString() },
  ]
  const clean = dataset.qualityWarnings.length === 1 && dataset.qualityWarnings[0].startsWith('No missing')

  return (
    <div className="overview">
      <dl className="overview-stats">
        {summary.map((s) => (
          <div key={s.label}><dt>{s.label}</dt><dd>{s.value}{s.note && <small>{s.note}</small>}</dd></div>
        ))}
      </dl>

      <div className="overview-grid">
        <section className="overview-chart" aria-label="Variable distribution">
          <div className="overview-chart-head">
            <h3>Distribution</h3>
            <SelectField label="Variable" value={variable?.name ?? ''} onChange={(e) => setSelected(e.target.value)} className="overview-picker">
              {dataset.columnStats.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
            </SelectField>
          </div>
          <div className="overview-canvas">{variable && <DistributionChart variable={variable} />}</div>
          <p className="overview-caption">
            {variable?.kind === 'numeric'
              ? `Histogram of ${(variable.count ?? variable.nonMissing).toLocaleString()} numeric observations, binned across the full dataset.`
              : `Most frequent categories out of ${variable?.unique ?? 0} distinct values.`}
          </p>
        </section>

        <section className="overview-quality" aria-label="Quick quality checks">
          <h3>Data quality</h3>
          <ul>
            {dataset.qualityWarnings.slice(0, 4).map((warning) => (
              <li key={warning} className={clean ? 'is-clean' : ''}>
                <Icon name={clean ? 'check' : 'warning'} size={16} />
                <span>{warning}</span>
              </li>
            ))}
          </ul>
          {dataset.qualityWarnings.length > 4 && <Button variant="ghost" size="sm" onClick={onOpenQuality}>See all {dataset.qualityWarnings.length} checks</Button>}
        </section>
      </div>
    </div>
  )
}
