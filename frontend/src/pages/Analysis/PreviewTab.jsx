import DataTable from './DataTable'

export default function PreviewTab({ dataset }) {
  return (
    <div>
      <p className="variables-note">First {dataset.sampleRows.length} of {dataset.rowCount.toLocaleString()} observations.</p>
      <DataTable caption="Data preview" maxHeight="32rem" columns={dataset.columns}
        rows={dataset.sampleRows.map((row) => dataset.columns.map((c) => row[c] ?? '—'))} />
    </div>
  )
}
