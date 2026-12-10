import { useState } from 'react'
import { datasetsApi } from '../../api'
import Button from '../../components/ui/Button/Button'
import { SelectField, Toggle } from '../../components/ui/Field/Field'
import { useToast } from '../../context/ToastContext'
import { downloadBlob, downloadFile, safeFileName } from '../../utils/download'
import { buildAnalysisCsv, buildAnalysisHtml } from './analysisExport'
import './PrepareDataTab.css'

export default function PrepareDataTab({ dataset }) {
  const toast = useToast()
  const [format, setFormat] = useState('csv')
  const [missing, setMissing] = useState('keep')
  const [dropDuplicates, setDropDuplicates] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  const exportPrepared = async () => {
    setBusy('data')
    setError('')
    try {
      const file = await datasetsApi.exportPrepared(dataset.id, { format, missing, dropDuplicates })
      downloadBlob(file.filename, file.blob)
      toast.success('Prepared data downloaded. The original dataset was not changed.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy('')
    }
  }

  const exportReport = async (type) => {
    setBusy(type)
    setError('')
    try {
      if (type === 'pdf') {
        const file = await datasetsApi.exportReportPdf(dataset.id)
        downloadBlob(file.filename, file.blob)
      } else {
        const report = buildAnalysisHtml(dataset)
        downloadFile(report.filename, report.content, 'text/html')
      }
      toast.success(`Analysis report downloaded as ${type.toUpperCase()}.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy('')
    }
  }

  const exportSummary = () => {
    const report = buildAnalysisCsv(dataset)
    downloadFile(report.filename, report.content, 'text/csv')
    toast.success('Statistics summary downloaded as CSV.')
  }

  const base = safeFileName(dataset.sourceName.replace(/\.[^.]+$/, ''), 'dataset')
  return (
    <div className="prepare-data">
      <section className="prepare-section">
        <div>
          <h3>Prepare a downloadable copy</h3>
          <p>Cleaning is applied only to the download. Your saved source data stays unchanged.</p>
        </div>
        <div className="prepare-options">
          <SelectField label="Download format" value={format} onChange={(event) => setFormat(event.target.value)}>
            <option value="csv">CSV</option>
            <option value="xlsx">Excel workbook (.xlsx)</option>
          </SelectField>
          <SelectField label="Missing values" value={missing} onChange={(event) => setMissing(event.target.value)}>
            <option value="keep">Leave as-is</option>
            <option value="drop-rows">Remove rows with any missing values</option>
            <option value="fill">Fill numeric with mean and categories with most common value</option>
          </SelectField>
          <Toggle
            label="Remove duplicate rows"
            description={`${dataset.duplicateRows.toLocaleString()} duplicate rows detected in the source.`}
            checked={dropDuplicates}
            onChange={setDropDuplicates}
          />
        </div>
        <Button variant="primary" icon="download" loading={busy === 'data'} disabled={Boolean(busy)} onClick={exportPrepared}>
          Download prepared data
        </Button>
      </section>

      <section className="prepare-section">
        <div>
          <h3>Export analysis</h3>
          <p>Download descriptive summaries and data-quality notes for <strong>{base}</strong>.</p>
        </div>
        <div className="prepare-export-actions">
          <Button icon="download" onClick={exportSummary} disabled={Boolean(busy)}>Statistics CSV</Button>
          <Button icon="download" loading={busy === 'html'} disabled={Boolean(busy)} onClick={() => exportReport('html')}>Full report HTML</Button>
          <Button icon="download" loading={busy === 'pdf'} disabled={Boolean(busy)} onClick={() => exportReport('pdf')}>Full report PDF</Button>
        </div>
        <p className="prepare-note">Use the Overview tab’s chart download control to save a distribution as PNG. Advanced-analysis results are exploratory and are not included in this descriptive report.</p>
      </section>

      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  )
}
