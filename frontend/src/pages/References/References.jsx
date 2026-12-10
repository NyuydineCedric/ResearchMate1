import { useMemo, useState } from 'react'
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
import { REFERENCE_TYPES, bibliographyText, sortReferences } from '../../utils/citations'
import { downloadFile } from '../../utils/download'
import { pluralize } from '../../utils/format'
import ReferenceCard from './ReferenceCard'
import ReferenceFormModal from './ReferenceFormModal'
import './References.css'

export default function References() {
  useDocumentTitle('References')
  const toast = useToast()
  const [confirm, confirmDialog] = useConfirm()
  const { data: references, loading, error, reload, setData } = useFetch(() => referencesApi.list(), [], { initialData: [] })

  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [editing, setEditing] = useState(null) // null | 'new' | reference

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return sortReferences(references)
      .filter((r) => !type || r.type === type)
      .filter((r) => !needle || `${r.title} ${r.authors} ${r.year} ${r.abstract}`.toLowerCase().includes(needle))
  }, [references, query, type])

  const copy = async (text, message) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(message)
    } catch {
      toast.error('Your browser blocked copying. Select the citation text and copy it manually.')
    }
  }

  const exportAll = () => {
    downloadFile('researchmate-bibliography.txt', bibliographyText(references))
    toast.success(`Exported ${pluralize(references.length, 'citation draft')}.`)
  }

  const onSaved = (saved, wasEdit) => {
    setData((current) => (wasEdit ? current.map((r) => (r.id === saved.id ? saved : r)) : [saved, ...current]))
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
        <p>Save the papers, books and pages you’re reading. You can insert their citations straight into a document.</p>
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
            <p className="references-count">{visible.length === references.length ? pluralize(references.length, 'reference') : `${visible.length} of ${references.length}`}</p>
          </div>
          {visible.length ? (
            visible.map((r) => <ReferenceCard key={r.id} reference={r} onEdit={setEditing} onDelete={onDelete} onCopy={copy} />)
          ) : (
            <div className="references-none">
              <EmptyState compact icon="search" title="Nothing matches" message="Try a different search or clear the source type filter." />
            </div>
          )}
        </section>
        <p className="references-disclaimer">
          <Icon name="info" size={15} /> Citation drafts are built from the details you enter. Check them against your course’s citation style before you submit.
        </p>
      </>
    )
  }

  return (
    <div className="references-page">
      <PageHeader
        title="References"
        subtitle="Collect sources, keep reading notes beside them, and copy citation drafts when you write."
        actions={isEmpty && !error ? null : (
          <>
            <Button icon="download" onClick={exportAll} disabled={!references.length}>Export bibliography</Button>
            <Button variant="primary" icon="plus" onClick={() => setEditing('new')}>Add reference</Button>
          </>
        )}
      />

      {error && <ErrorMessage onRetry={reload}>{error}</ErrorMessage>}
      {content}

      <ReferenceFormModal open={editing !== null} reference={editing && editing !== 'new' ? editing : undefined}
        onClose={() => setEditing(null)} onSaved={onSaved} />
      {confirmDialog}
    </div>
  )
}