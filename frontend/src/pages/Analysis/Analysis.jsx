import { useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { datasetsApi } from '../../api'
import Button from '../../components/ui/Button/Button'
import EmptyState from '../../components/ui/EmptyState/EmptyState'
import { Select } from '../../components/ui/Field/Field'
import PageHeader from '../../components/ui/PageHeader/PageHeader'
import { ErrorMessage, Skeleton } from '../../components/ui/Spinner/Spinner'
import Tabs from '../../components/ui/Tabs/Tabs'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../hooks/useConfirm'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useFetch } from '../../hooks/useFetch'
import { downloadFile } from '../../utils/download'
import { relativeTimeInline } from '../../utils/format'
import { buildAnalysisCsv } from './analysisExport'
import AdvancedAnalysisTab from './AdvancedAnalysisTab'
import DatasetImport from './DatasetImport'
import OverviewTab from './OverviewTab'
import PrepareDataTab from './PrepareDataTab'
import PreviewTab from './PreviewTab'
import QualityTab from './QualityTab'
import VariablesTab from './VariablesTab'
import './Analysis.css'

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'variables', label: 'Variables' },
  { id: 'preview', label: 'Data preview' },
  { id: 'quality', label: 'Data quality' },
  { id: 'advanced', label: 'Advanced analyses' },
  { id: 'prepare', label: 'Prepare & export' },
]

export default function Analysis() {
  useDocumentTitle('Data analysis')
  const { datasetId } = useParams()
  const [searchParams] = useSearchParams()
  const requestedProjectId = Number(searchParams.get('projectId'))
  const projectId = Number.isSafeInteger(requestedProjectId) && requestedProjectId > 0
    ? requestedProjectId
    : null
  const navigate = useNavigate()
  const toast = useToast()
  const [confirm, confirmDialog] = useConfirm()

  const list = useFetch(() => datasetsApi.list(), [], { initialData: [] })
  const datasets = list.data
  const visibleDatasets = useMemo(
    () => projectId ? datasets.filter((dataset) => dataset.projectId === projectId) : datasets,
    [datasets, projectId],
  )
  const requestedDatasetId = Number(datasetId)
  const activeId = datasetId && visibleDatasets.some((dataset) => dataset.id === requestedDatasetId)
    ? requestedDatasetId
    : visibleDatasets[0]?.id ?? null

  const detail = useFetch(() => (activeId ? datasetsApi.get(activeId) : Promise.resolve(null)), [activeId])
  const dataset = detail.data && detail.data.id === activeId ? detail.data : null

  const [tab, setTab] = useState('overview')
  const [importing, setImporting] = useState(false)

  const options = useMemo(() => visibleDatasets.map((d) => (
    <option key={d.id} value={d.id}>{d.sourceName} · {d.rowCount.toLocaleString()} {d.rowCount === 1 ? 'row' : 'rows'}{d.questionnaireId ? ' · questionnaire' : ''}</option>
  )), [visibleDatasets])

  const handleImported = async (created) => {
    setImporting(false)
    toast.success(`Imported ${created.rowCount.toLocaleString()} rows and ${created.columnCount} variables.`)
    await list.reload({ silent: true })
    setTab('overview')
    navigate(`/analysis/${created.id}${created.projectId ? `?projectId=${created.projectId}` : ''}`)
  }

  const handleExport = () => {
    const { filename, content } = buildAnalysisCsv(dataset)
    downloadFile(filename, content, 'text/csv')
    toast.success('Analysis exported as CSV.')
  }

  const handleDelete = async () => {
    const ok = await confirm({ title: 'Delete this dataset?', message: `“${dataset.sourceName}” and its analysis will be permanently removed. Questionnaire responses are not affected.`, confirmLabel: 'Delete dataset', danger: true })
    if (!ok) return
    try {
      await datasetsApi.remove(dataset.id)
      toast.success('Dataset deleted.')
      await list.reload({ silent: true })
      navigate(`/analysis${projectId ? `?projectId=${projectId}` : ''}`)
    } catch (err) {
      toast.error(err.message)
    }
  }

  const noData = !list.loading && visibleDatasets.length === 0

  return (
    <div className="analysis-page">
      <PageHeader
        title="Data analysis"
        subtitle="Explore student, research, and business data with statistical analyses, quality checks, and downloadable reports."
        actions={<Button variant="primary" icon="upload" onClick={() => setImporting((v) => !v)}>Import dataset</Button>}
      />

      {importing && <DatasetImport initialProjectId={projectId} onImported={handleImported} onClose={() => setImporting(false)} />}
      {list.error && <ErrorMessage onRetry={list.reload}>{list.error}</ErrorMessage>}

      {noData && !importing ? (
        <EmptyState icon="analysis" title="No datasets yet"
          message="Import a supported data file, or collect responses in a questionnaire and send them here."
          action={<Button variant="primary" icon="upload" onClick={() => setImporting(true)}>Import your first dataset</Button>} />
      ) : visibleDatasets.length > 0 && (
        <>
          <div className="analysis-toolbar">
            <label className="analysis-picker">
              <span className="field-label">Dataset</span>
              <Select aria-label="Dataset" value={activeId ?? ''} onChange={(e) => navigate(`/analysis/${e.target.value}`)}>{options}</Select>
            </label>
            {dataset && <p className="analysis-meta">{dataset.projectTitle ? `Project: ${dataset.projectTitle}` : 'Not linked to a project'} · {dataset.questionnaireId ? 'From a questionnaire' : `Imported ${relativeTimeInline(dataset.createdAt)}`}</p>}
            <div className="analysis-toolbar-actions">
              <Button icon="download" onClick={handleExport} disabled={!dataset}>Export analysis</Button>
              <Button variant="ghost" icon="trash" onClick={handleDelete} disabled={!dataset} aria-label="Delete dataset" />
            </div>
          </div>

          {detail.error ? (
            <ErrorMessage onRetry={detail.reload}>{detail.error}</ErrorMessage>
          ) : !dataset ? (
            <div className="analysis-loading"><Skeleton height="6rem" /><Skeleton height="18rem" /></div>
          ) : (
            <>
              <Tabs label="Analysis views" value={tab} onChange={setTab} tabs={TABS} />
              <div className="analysis-panel" role="tabpanel">
                {tab === 'overview' && <OverviewTab key={dataset.id} dataset={dataset} onOpenQuality={() => setTab('quality')} />}
                {tab === 'variables' && <VariablesTab dataset={dataset} />}
                {tab === 'preview' && <PreviewTab dataset={dataset} />}
                {tab === 'quality' && <QualityTab dataset={dataset} />}
                {tab === 'advanced' && <AdvancedAnalysisTab key={`advanced-${dataset.id}`} dataset={dataset} />}
                {tab === 'prepare' && <PrepareDataTab dataset={dataset} />}
              </div>
            </>
          )}
        </>
      )}
      {confirmDialog}
    </div>
  )
}
