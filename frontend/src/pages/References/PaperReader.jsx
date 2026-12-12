import { useEffect, useMemo, useState } from 'react'
import { referencesApi } from '../../api'
import Button, { IconButton } from '../../components/ui/Button/Button'
import { TextareaField } from '../../components/ui/Field/Field'
import Modal from '../../components/ui/Modal/Modal'
import { ErrorMessage, Skeleton } from '../../components/ui/Spinner/Spinner'
import './PaperReader.css'

function highlightedText(text, annotations) {
  const marks = annotations
    .filter((annotation) => annotation.kind === 'highlight' && annotation.quote)
    .map((annotation) => annotation.quote)
  const segments = []
  let cursor = 0
  for (const mark of marks) {
    const position = text.indexOf(mark, cursor)
    if (position < 0) continue
    if (position > cursor) segments.push(text.slice(cursor, position))
    segments.push(<mark key={`${position}-${mark.slice(0, 12)}`}>{mark}</mark>)
    cursor = position + mark.length
  }
  if (cursor < text.length) segments.push(text.slice(cursor))
  return segments
}

export default function PaperReader({ reference, onClose, onChanged }) {
  const [pages, setPages] = useState([])
  const [annotations, setAnnotations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activePage, setActivePage] = useState(1)
  const [selection, setSelection] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([
      referencesApi.pdfText(reference.id),
      referencesApi.annotations(reference.id),
    ]).then(([nextPages, nextAnnotations]) => {
      if (!active) return
      setPages(nextPages)
      setAnnotations(nextAnnotations)
      setError('')
    }).catch((cause) => {
      if (active) setError(cause.message)
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [reference.id])

  const pageAnnotations = useMemo(
    () => annotations.filter((annotation) => annotation.page === activePage),
    [annotations, activePage],
  )

  const saveAnnotation = async (kind) => {
    const quote = window.getSelection()?.toString().trim() ?? ''
    const annotationQuote = kind === 'highlight' ? (selection || quote) : (selection || quote)
    setSaving(true)
    setError('')
    try {
      const saved = await referencesApi.addAnnotation(reference.id, {
        kind,
        page: activePage,
        quote: annotationQuote,
        note: note.trim(),
      })
      setAnnotations((current) => [...current, saved])
      setSelection('')
      setNote('')
      window.getSelection()?.removeAllRanges()
      onChanged?.(reference.id)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setSaving(false)
    }
  }

  const removeAnnotation = async (annotation) => {
    try {
      await referencesApi.removeAnnotation(reference.id, annotation.id)
      setAnnotations((current) => current.filter((item) => item.id !== annotation.id))
      onChanged?.(reference.id)
    } catch (cause) {
      setError(cause.message)
    }
  }

  const currentPage = pages.find((page) => page.page === activePage)

  return (
    <Modal open onClose={onClose} size="lg" className="paper-reader-modal"
      title={reference.title} description={`${reference.authors || 'Author not listed'} · ${reference.year || 'Year not listed'} · PDF pages and notes`}>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {loading ? <div className="paper-reader-loading"><Skeleton height="22rem" /><Skeleton height="8rem" /></div> : (
        <div className="paper-reader-layout">
          <div className="paper-reader-document">
            <iframe title={`PDF reader: ${reference.title}`}
              src={`/api/references/${reference.id}/pdf#page=${activePage}`} />
          </div>
          <section className="paper-reader-notes" aria-label="PDF text and annotations">
            <label className="paper-page-select">PDF page
              <select value={activePage} onChange={(event) => {
                setActivePage(Number(event.target.value))
                setSelection('')
              }}>
                {pages.map((page) => <option key={page.page} value={page.page}>Page {page.page}</option>)}
              </select>
            </label>
            {currentPage?.text ? (
              <div className="paper-page-text" onMouseUp={() => setSelection(window.getSelection()?.toString().trim() ?? '')}>
                {highlightedText(currentPage.text, pageAnnotations)}
              </div>
            ) : (
              <p className="paper-no-text">No selectable text was extracted for this page. You can still read the PDF and add a page note.</p>
            )}
            {selection && <p className="paper-selection">Selected text: “{selection.slice(0, 300)}{selection.length > 300 ? '…' : ''}”</p>}
            <TextareaField label="Note" optional rows={3} value={note} onChange={(event) => setNote(event.target.value)}
              placeholder="Add your observation or explain why this passage matters." />
            <div className="paper-annotation-actions">
              <Button size="sm" onClick={() => saveAnnotation('highlight')} disabled={!selection || saving}>Highlight passage</Button>
              <Button size="sm" variant="primary" onClick={() => saveAnnotation('note')} disabled={!note.trim() || saving} loading={saving}>Save note</Button>
            </div>
            <h3>Page {activePage} annotations</h3>
            {pageAnnotations.length ? pageAnnotations.map((annotation) => (
              <article className={`paper-annotation is-${annotation.kind}`} key={annotation.id}>
                <div>
                  <strong>{annotation.kind === 'highlight' ? 'Highlight' : 'Note'}</strong>
                  {annotation.quote && <blockquote>{annotation.quote}</blockquote>}
                  {annotation.note && <p>{annotation.note}</p>}
                </div>
                <IconButton icon="trash" size="sm" label="Delete annotation" onClick={() => removeAnnotation(annotation)} />
              </article>
            )) : <p className="paper-annotation-empty">No notes or highlights on this page.</p>}
          </section>
        </div>
      )}
    </Modal>
  )
}
