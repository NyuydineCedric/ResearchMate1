import Icon from '../../components/ui/Icon/Icon'
import { formatNumber } from '../../utils/format'
import DataTable from './DataTable'
import './QualityTab.css'

export default function QualityTab({ dataset }) {
  const clean = dataset.qualityWarnings.length === 1 && dataset.qualityWarnings[0].startsWith('No missing')
  const missing = dataset.columnStats.filter((s) => s.missing > 0).sort((a, b) => b.missing - a.missing)
  return (
    <div className="quality">
      <section>
        <h3>Checks</h3>
        <ul className="quality-list">
          {dataset.qualityWarnings.map((warning) => (
            <li key={warning} className={clean ? 'is-clean' : ''}><Icon name={clean ? 'check' : 'warning'} size={16} /><span>{warning}</span></li>
          ))}
        </ul>
        <p className="quality-note">Nothing is changed or removed from your original data.</p>
      </section>
      <section>
        <h3>Missing values by variable</h3>
        {missing.length ? (
          <DataTable caption="Missing values by variable" columns={['Variable', 'Missing', 'Missing %']} numericColumns={[1, 2]}
            rows={missing.map((s) => [s.name, s.missing, `${formatNumber(dataset.rowCount ? (s.missing / dataset.rowCount) * 100 : 0, 1)}%`])} />
        ) : <p className="quality-note">No missing values detected.</p>}
      </section>
    </div>
  )
}
