import { useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { referencesApi } from '../../api'
import Button from '../../components/ui/Button/Button'
import EmptyState from '../../components/ui/EmptyState/EmptyState'
import { Input, Select } from '../../components/ui/Field/Field'
import Icon from '../../components/ui/Icon/Icon'
import PageHeader from '../../components/ui/PageHeader/PageHeader'
import { ErrorMessage, Skeleton } from '../../components/ui/Spinner/Spinner'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../hooks/useConfirm'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useFetch } from '../../hooks/useFetch'
import {
  CITATION_STYLES,
  REFERENCE_TYPES,
  bibliographyBibTeX,
  bibliographyRIS,
  bibliographyText,
  getCitationStyle,
  saveCitationStyle,
  sortReferences,
} from '../../utils/citations'
import { downloadFile } from '../../utils/download'
import { pluralize } from '../../utils/format'
import ReferenceCard from './ReferenceCard'
import ReferenceFormModal from './ReferenceFormModal'
import PaperReader from './PaperReader'
import { AcademicDiscovery, LiteratureReviewAssistant } from './ReferenceTools'
import './References.css'

export default function References() {
  useDocumentTitle('References')
  const [searchParams] = useSearchParams()
  const requestedProjectId = Number(searchParams.get('projectId'))
  const projectId = Number.isSafeInteger(requestedProjectId) && requestedProjectId > 0
    ? requestedProjectId
    : null
  const toast = useToast()
  const [confirm, confirmDialog] = useConfirm()
  const { data: references, loading, error, reload, setData } = useFetch(
    () => referencesApi.list(projectId),
    [projectId],
    { initialData: [] },
  )

  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [category, setCategory] = useState('')
  const [editing, setEditing] = useState(null) // null | 'new' | reference
  const [prefill, setPrefill] = useState(null)
  const [view, setView] = useState('library')
  const [citationStyle, setCitationStyle] = useState(getCitationStyle)
  const [exportFormat, setExportFormat] = useState('bibtex')
  const [reader, setReader] = useState(null)
  const [uploadTarget, setUploadTarget] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState('')
  const [pendingImport, setPendingImport] = useState(null)
  const pdfInput = useRef(null)
  const importInput = useRef(null)

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return sortReferences(references)
      .filter((r) => !type || r.type === type)
      .filter((r) => !category || (r.tags || '').split(/\s*;\s*/).includes(category))
      .filter((r) => !needle || `${r.title} ${r.authors} ${r.year} ${r.abstract} ${r.doi} ${r.journal} ${r.tags}`.toLowerCase().includes(needle))
  }, [references, query, type, category])

  const categories = useMemo(
    () => [...new Set(references.flatMap((reference) => (reference.tags || '').split(/\s*;\s*/).filter(Boolean)))].sort(),
    [references],
  )

  const copy = async (text, message) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(message)
    } catch {
      toast.error('Your browser blocked copying. Select the citation text and copy it manually.')
    }
  }

  const exportAll = () => {
    if (exportFormat === 'bibtex') {
      downloadFile('researchmate-references.bib', bibliographyBibTeX(references), 'application/x-bibtex')
    } else if (exportFormat === 'ris') {
      downloadFile('researchmate-references.ris', bibliographyRIS(references), 'application/x-research-info-systems')
    } else {
      downloadFile('researchmate-bibliography.txt', bibliographyText(references, citationStyle))
    }
    toast.success(`Exported ${pluralize(references.length, 'reference')}.`)
  }

  const uploadPdf = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !uploadTarget) return
    if (!file.name.toLowerCase().endsWith('.pdf') || file.size > 6_000_000) {
      setUploadError('Choose a PDF file no larger than 6 MB.')
      return
    }
    setUploading(true)
    setUploadError('')
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.onerror = () => reject(new Error('The PDF could not be read from this device.'))
        reader.readAsDataURL(file)
      })
      const fileBase64 = String(dataUrl).split(',')[1]
      const pdf = await referencesApi.uploadPdf(uploadTarget.id, file.name, fileBase64)
      const updated = { ...uploadTarget, hasPdf: true, pdfFilename: pdf.fileName }
      setData((current) => current.map((reference) => reference.id === updated.id ? updated : reference))
      setReader(updated)
      toast.success(`PDF saved (${pdf.pageCount} pages).`)
    } catch (cause) {
      setUploadError(cause.message)
      toast.error(cause.message)
    } finally {
      setUploading(false)
      setUploadTarget(null)
    }
  }

  const importFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const extension = file.name.split('.').pop()?.toLowerCase()
    if (!['bib', 'ris'].includes(extension) || file.size > 250_000) {
      setImportError('Choose a .bib or .ris file no larger than 250 KB.')
      return
    }
    setImporting(true)
    setImportError('')
    try {
      const content = await file.text()
      const preview = await referencesApi.previewImport(extension, content)
      setPendingImport({ format: extension, content, references: preview })
    } catch (cause) {
      setImportError(cause.message)
      toast.error(cause.message)
    } finally {
      setImporting(false)
    }
  }

  const confirmImport = async () => {
    if (!pendingImport || importing) return
    setImporting(true)
    setImportError('')
    try {
      const imported = await referencesApi.importFile(pendingImport.format, pendingImport.content, projectId)
      setData((current) => [...imported, ...current])
      setPendingImport(null)
      toast.success(`Imported ${pluralize(imported.length, 'reference')}. Verify citation details against the sources.`)
    } catch (cause) {
      setImportError(cause.message)
      toast.error(cause.message)
    } finally {
      setImporting(false)
    }
  }

  const changeStyle = (nextStyle) => {
    setCitationStyle(nextStyle)
    saveCitationStyle(nextStyle)
  }

  const onSaved = (saved, wasEdit) => {
    setData((current) => {
      if (projectId && saved.projectId !== projectId) {
        return current.filter((reference) => reference.id !== saved.id)
      }
      return wasEdit
        ? current.map((reference) => (reference.id === saved.id ? saved : reference))
        : [saved, ...current]
    })
    setPrefill(null)
    toast.success(wasEdit ? 'Reference updated.' : 'Reference saved.')
  }

  const onDelete = async (reference) => {
    const ok = await confirm({ title: 'Delete this reference?', message: `“${reference.title}” will be removed from your library.`, confirmLabel: 'Delete', danger: true })
    if (!ok) return
    try {
      await referencesApi.remove(reference.id)
      setData((current) => current.filter((r) => r.id !== reference.id))
      toast.success('Reference deleted.')
    } catch (err) {
      toast.error(err.message)
    }
  }

  const isEmpty = !loading && references.length === 0

  let content
  if (loading && !references.length) {
    content = <div className="references-loading">{[0, 1, 2].map((n) => <Skeleton key={n} height="9rem" />)}</div>
  } else if (isEmpty) {
    content = error ? null : (
      <section className="references-empty">
        <span className="references-empty-icon"><Icon name="references" size={24} /></span>
        <h2>Add your first reference</h2>
        <p>Search academic indexes, import a DOI, or add the papers and sources you’re reading.</p>
        <Button variant="primary" icon="plus" onClick={() => setEditing('new')}>Add reference</Button>
      </section>
    )
  } else {
    content = (
      <>
        <section className="references-panel">
          <div className="references-toolbar">
            <label className="references-search">
              <Icon name="search" size={17} />
              <Input type="search" aria-label="Search references" placeholder="Search title, author or notes" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            <Select aria-label="Filter by source type" value={type} onChange={(e) => setType(e.target.value)} className="references-type">
              <option value="">All source types</option>
              {REFERENCE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
            <Select aria-label="Filter by category tag" value={category} onChange={(e) => setCategory(e.target.value)} className="references-type">
              <option value="">All categories</option>
              {categories.map((tag) => <option key={tag} value={tag}>{tag}</option>)}
            </Select>
            <p className="references-count">{visible.length === references.length ? pluralize(references.length, 'reference') : `${visible.length} of ${references.length}`}</p>
          </div>
          {visible.length ? (
            visible.map((r) => <ReferenceCard key={r.id} reference={r} style={citationStyle}
              onEdit={(reference) => { setPrefill(null); setEditing(reference) }}
              onDelete={onDelete} onCopy={copy}
              onReadPdf={setReader}
              onUploadPdf={(reference) => { setUploadError(''); setUploadTarget(reference); pdfInput.current?.click() }} />)
          ) : (
            <div className="references-none">
              <EmptyState compact icon="search" title="Nothing matches" message="Try a different search or clear the source type filter." />
            </div>
          )}
        </section>
        <p className="references-disclaimer">
          <Icon name="info" size={15} /> Verify imported metadata and generated citations against the published source and your university's style guide.
        </p>
      </>
    )
  }

  return (
    <div className="references-page">
      <PageHeader
        title="References"
        subtitle={projectId
          ? 'Manage, annotate and cite this project’s research sources.'
          : 'Discover papers, manage citations and build your research library.'}
        actions={(
          <div className="reference-header-actions">
            <Select aria-label="Citation style" value={citationStyle} onChange={(event) => changeStyle(event.target.value)}>
              {CITATION_STYLES.map((style) => <option key={style.value} value={style.value}>{style.label}</option>)}
            </Select>
            <Select aria-label="Export format" value={exportFormat} onChange={(event) => setExportFormat(event.target.value)}>
              <option value="bibtex">BibTeX</option><option value="ris">RIS</option><option value="text">Text bibliography</option>
            </Select>
            <Button icon="download" onClick={exportAll} disabled={!references.length}>Export</Button>
            <Button icon="upload" onClick={() => importInput.current?.click()} loading={importing}>Import .bib/.ris</Button>
            <Button variant="primary" icon="plus" onClick={() => { setPrefill(null); setEditing('new') }}>Add reference</Button>
          </div>
        )}
      />

      {error && <ErrorMessage onRetry={reload}>{error}</ErrorMessage>}
      {importError && <ErrorMessage>{importError}</ErrorMessage>}
      {uploadError && <ErrorMessage>{uploadError}</ErrorMessage>}
      {pendingImport && (
        <section className="references-import-preview" aria-label="Review imported metadata">
          <div className="references-import-preview-head">
            <div>
              <h2>Review import · {pluralize(pendingImport.references.length, 'reference')}</h2>
              <p>These records have not been saved yet. Confirm the metadata before importing.</p>
            </div>
            <div className="reference-card-actions">
              <Button onClick={() => setPendingImport(null)} disabled={importing}>Cancel import</Button>
              <Button variant="primary" icon="check" onClick={confirmImport} loading={importing}>Save reviewed references</Button>
            </div>
          </div>
          <ul>{pendingImport.references.map((reference, index) => (
            <li key={`${reference.doi}-${index}`}>
              <strong>{reference.title}</strong>
              <span>{[reference.authors, reference.year, reference.journal, reference.doi].filter(Boolean).join(' · ') || 'Some metadata was not present in the file.'}</span>
            </li>
          ))}</ul>
        </section>
      )}
      <input ref={importInput} className="references-hidden-input" type="file" accept=".bib,.ris,text/plain" onChange={importFile} />
      <input ref={pdfInput} className="references-hidden-input" type="file" accept=".pdf,application/pdf" onChange={uploadPdf} disabled={uploading} />

      <nav className="references-tabs" aria-label="Research library">
        {[
          ['library', 'My library'],
          ['discover', 'Discover papers'],
          ['review', 'Literature review assistant'],
        ].map(([key, label]) => (
          <button type="button" key={key} className={view === key ? 'is-active' : ''}
            aria-current={view === key ? 'page' : undefined} onClick={() => setView(key)}>{label}</button>
        ))}
      </nav>
      {view === 'library' ? content : view === 'discover'
        ? <AcademicDiscovery projectId={projectId} onReview={(draft) => { setPrefill(draft); setEditing('new') }} />
        : <LiteratureReviewAssistant references={references} />}

      <ReferenceFormModal
        open={editing !== null}
        reference={editing && editing !== 'new' ? editing : undefined}
        prefill={prefill}
        initialProjectId={projectId}
        onClose={() => { setEditing(null); setPrefill(null) }}
        onSaved={onSaved}
      />
      {reader && <PaperReader reference={reader} onClose={() => setReader(null)} />}
      {confirmDialog}
    </div>
  )
}