import { useRef, useState } from 'react'
import { datasetsApi } from '../../api'
import Button from '../../components/ui/Button/Button'
import Icon from '../../components/ui/Icon/Icon'
import ProjectSelect from '../../components/shared/ProjectSelect/ProjectSelect'
import { MAX_DATASET_BYTES, fileExtension, fileToBase64, readTextFile } from '../../utils/files'
import './DatasetImport.css'

export default function DatasetImport({ initialProjectId = null, onImported, onClose }) {
  const input = useRef(null)
  const [file, setFile] = useState(null)
  const [projectId, setProjectId] = useState(initialProjectId)
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const choose = (candidate) => {
    setError('')
    if (!candidate) return
    const ext = fileExtension(candidate.name)
    if (!['csv', 'xlsx', 'json', 'sav', 'dta', 'parquet', 'pdf', 'docx', 'txt', 'md', 'markdown'].includes(ext)) {
      setError('Choose CSV, XLSX, JSON, SPSS, Stata, Parquet, PDF, DOCX, TXT, or Markdown.')
      return
    }
    if (candidate.size > MAX_DATASET_BYTES) { setError('Files must be 6 MB or smaller.'); return }
    setFile(candidate)
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!file) { setError('Choose a data file first.'); return }
    setBusy(true)
    setError('')
    try {
      const ext = fileExtension(file.name)
      const payload = { sourceName: file.name, projectId }
      if (ext === 'csv' || ext === 'json') await readTextFile(file)
      payload.fileBase64 = await fileToBase64(file)
      const dataset = await datasetsApi.importFile(payload)
      onImported(dataset)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="import-panel" onSubmit={submit}>
      <div
        className={`dropzone${dragging ? ' is-dragging' : ''}${file ? ' has-file' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); choose(e.dataTransfer.files?.[0]) }}
      >
        <Icon name={file ? 'file' : 'upload'} size={26} />
        {file ? (
          <p><strong>{file.name}</strong><span>{(file.size / 1024).toFixed(1)} KB</span></p>
        ) : (
          <p><strong>Drop a file here</strong><span>or choose one from your computer</span></p>
        )}
        <Button size="sm" onClick={() => input.current?.click()}>{file ? 'Choose another' : 'Browse files'}</Button>
        <input ref={input} type="file" hidden accept=".csv,.xlsx,.json,.sav,.dta,.parquet,.pdf,.docx,.txt,.md,.markdown"
          onChange={(e) => { choose(e.target.files?.[0]); e.target.value = '' }} />
      </div>

      <div className="import-side">
        <ProjectSelect value={projectId} onChange={setProjectId} label="Related project" emptyLabel="No project" />
        <p className="import-help">CSV, XLSX, JSON, SPSS, Stata, Parquet, PDF, DOCX, TXT, or Markdown; up to 6 MB, 10,000 rows, and 100 columns. Tabular files need column names. PDF and document files are analyzed as text, not scanned images or extracted tables. Data stays in your local database.</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="import-actions">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" loading={busy} disabled={!file}>Import and analyse</Button>
        </div>
      </div>
    </form>
  )
}
