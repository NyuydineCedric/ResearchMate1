import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { documentsApi, referencesApi } from '../../api'
import ProjectSelect from '../../components/shared/ProjectSelect/ProjectSelect'
import Button from '../../components/ui/Button/Button'
import { ErrorMessage } from '../../components/ui/Spinner/Spinner'
import { useSettings } from '../../context/SettingsContext'
import { useToast } from '../../context/ToastContext'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import { useConfirm } from '../../hooks/useConfirm'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useFetch } from '../../hooks/useFetch'
import { readStorage, removeStorage, writeStorage } from '../../hooks/useLocalStorage'
import { getCitationStyle, saveCitationStyle, refreshBibliographyHtml } from '../../utils/citations'
import { aiContentToHtml, escapeHtml, fromStoredContent, sanitizeHtml, toStoredContent } from '../../utils/richText'
import { relativeTimeInline } from '../../utils/format'
import DocumentPaper from './DocumentPaper'
import EditorStatusBar from './EditorStatusBar'
import ExportDialog from './ExportDialog'
import { exportDocument } from './exportDocument'
import { pageGeometry } from './pageSetup'
import Ribbon from './Ribbon'
import DocumentReview from './DocumentReview'
import SavedDocuments from './SavedDocuments'
import ShareDialog from './ShareDialog'
import { useEditorCommands } from './useEditorCommands'
import WritingAssistantDialog from './WritingAssistantDialog'
import './Editor.css'

const DRAFT_KEY = 'researchmate.editor-draft'

export default function Editor() {
  const { documentId } = useParams()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const requestedProjectId = Number(searchParams.get('projectId'))
  const initialProjectId = Number.isSafeInteger(requestedProjectId) && requestedProjectId > 0
    ? requestedProjectId
    : null
  const navigate = useNavigate()
  const toast = useToast()
  const { settings, update } = useSettings()
  const [confirm, confirmDialog] = useConfirm()

  const docs = useFetch(() => documentsApi.list(), [], { initialData: [] })
  const docsRef = useRef(docs.data)
  docsRef.current = docs.data

  const paperRef = useRef(null)
  const importedDraftRef = useRef(false)
  const editableRef = useRef(null)
  const titleRef = useRef(null)
  const wasReviewOpenRef = useRef(false)

  const [title, setTitle] = useState('')
  const [projectId, setProjectId] = useState(initialProjectId)
  const refs = useFetch(() => referencesApi.list(), [], { initialData: [] })
  const [citationStyle, setCitationStyle] = useState(getCitationStyle)
  const [currentId, setCurrentId] = useState(null)
  const currentIdRef = useRef(null)
  const [reviewAfterLoadId, setReviewAfterLoadId] = useState(null)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [revision, setRevision] = useState(0)
  const [saving, setSaving] = useState(false)
  const [savedAt, setSavedAt] = useState(null)
  const [metrics, setMetrics] = useState({ words: 0, chars: 0, pages: 1 })
  const [zoom, setZoom] = useState(1)
  const [focusMode, setFocusMode] = useState(false)
  const [recovery, setRecovery] = useState(null)
  const [aiOpen, setAiOpen] = useState(false)
  const [aiSelection, setAiSelection] = useState('')
  const [aiSelectionHtml, setAiSelectionHtml] = useState('')
  const [exportOpen, setExportOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)

  const setup = { pageSize: settings.pageSize, orientation: settings.orientation, margins: settings.margins }
  const geometry = useMemo(() => pageGeometry(setup), [setup.pageSize, setup.orientation, setup.margins]) // eslint-disable-line react-hooks/exhaustive-deps

  useDocumentTitle(title ? `${title} · Documents` : 'Documents')
  useBeforeUnload(dirty)

  useEffect(() => {
    const timer = window.setInterval(() => docs.reload({ silent: true }), 10000)
    return () => window.clearInterval(timer)
  }, [docs.reload])

  const markDirty = useCallback(() => { setDirty(true); setRevision((r) => r + 1) }, [])
  const onMetrics = useCallback((patch) => setMetrics((m) => ({ ...m, ...patch })), [])
  const cmd = useEditorCommands(editableRef, { onChange: markDirty })
  useEffect(() => { cmd.setPageHeight(geometry.height) }, [geometry.height]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- loading documents ---------- */
  const loadDocument = useCallback((doc) => {
    paperRef.current?.setHtml(fromStoredContent(doc.content))
    setTitle(doc.title)
    setProjectId(doc.projectId)
    setCurrentId(doc.id)
    currentIdRef.current = doc.id
    setSavedAt(doc.updatedAt)
    setDirty(false)
    setRecovery(null)
    setReviewOpen(false)
  }, [])

  const resetToBlank = useCallback(() => {
    paperRef.current?.setHtml('')
    setTitle('')
    setProjectId(initialProjectId)
    setCurrentId(null)
    currentIdRef.current = null
    setSavedAt(null)
    setDirty(false)
    setRecovery(null)
    setReviewOpen(false)
  }, [initialProjectId])

  useEffect(() => {
    if (docs.loading || !documentId) return
    const id = Number(documentId)
    if (id === currentIdRef.current) return
    const found = docsRef.current.find((d) => d.id === id)
    if (found) loadDocument(found)
    else { toast.error('That document no longer exists.'); navigate('/editor', { replace: true }) }
  }, [documentId, docs.loading, loadDocument, navigate, toast])

  useEffect(() => {
    const incoming = location.state?.questionnaireDraft
    if (docs.loading || documentId || importedDraftRef.current || !incoming) return
    if (typeof incoming.title !== 'string' || typeof incoming.html !== 'string') return
    importedDraftRef.current = true
    paperRef.current?.setHtml(sanitizeHtml(incoming.html))
    setTitle(incoming.title.slice(0, 200))
    setProjectId(Number.isSafeInteger(incoming.projectId) && incoming.projectId > 0 ? incoming.projectId : null)
    setCurrentId(null)
    currentIdRef.current = null
    setSavedAt(null)
    setDirty(true)
    setRevision((value) => value + 1)
    toast.info('Questionnaire copied into a new document draft. The original questionnaire is unchanged.')
    navigate('/editor', { replace: true, state: null })
  }, [documentId, docs.loading, location.state, navigate, toast])

  useEffect(() => {
    if (!currentId || dirty) return
    const latest = docs.data.find((doc) => doc.id === currentId)
    if (latest && latest.updatedAt !== savedAt) loadDocument(latest)
  }, [currentId, dirty, docs.data, loadDocument, savedAt])

  useEffect(() => {
    if (!reviewAfterLoadId || currentId !== reviewAfterLoadId || docs.loading) return
    setReviewOpen(true)
    setReviewAfterLoadId(null)
  }, [currentId, docs.loading, reviewAfterLoadId])

  useEffect(() => {
    if (reviewOpen) {
      wasReviewOpenRef.current = true
      return
    }
    if (!wasReviewOpenRef.current || !currentId) return
    wasReviewOpenRef.current = false
    const doc = docs.data.find((item) => item.id === currentId)
    if (doc) paperRef.current?.setHtml(fromStoredContent(doc.content))
  }, [currentId, docs.data, reviewOpen])

  // Offer to restore a recovery copy left by a closed tab or crash.
  useEffect(() => {
    if (docs.loading) return
    const draft = readStorage(DRAFT_KEY, null)
    const wanted = documentId ? Number(documentId) : null
    if (draft && (draft.documentId ?? null) === wanted && draft.html) setRecovery(draft)
  }, [docs.loading]) // eslint-disable-line react-hooks/exhaustive-deps

  // Keep a local recovery copy while there are unsaved changes.
  useEffect(() => {
    if (!dirty || !settings.autoSave) return undefined
    const timer = window.setTimeout(() => {
      writeStorage(DRAFT_KEY, { title, projectId, documentId: currentIdRef.current, html: paperRef.current?.getHtml() ?? '', savedAt: Date.now() })
    }, 800)
    return () => window.clearTimeout(timer)
  }, [revision, title, projectId, dirty, settings.autoSave])

  const restoreDraft = () => {
    paperRef.current.setHtml(recovery.html)
    setTitle(recovery.title ?? '')
    setProjectId(recovery.projectId ?? null)
    setDirty(true)
    setRecovery(null)
    toast.success('Recovered your unsaved draft.')
  }
  const discardDraft = () => { removeStorage(DRAFT_KEY); setRecovery(null) }

  /* ---------- saving ---------- */
  const save = useCallback(async () => {
    if (saving) return
    if (!title.trim()) {
      toast.error('Add a title before saving.')
      titleRef.current?.focus()
      return
    }
    setSaving(true)
    const html = refreshBibliographyHtml(paperRef.current.getHtml(), refs.data, citationStyle)
    const payload = { title: title.trim(), content: toStoredContent(html), projectId }
    try {
      const doc = currentIdRef.current ? await documentsApi.update(currentIdRef.current, payload) : await documentsApi.create(payload)
      const isNew = currentIdRef.current === null
      currentIdRef.current = doc.id
      setCurrentId(doc.id)
      setSavedAt(doc.updatedAt)
      setDirty(false)
      removeStorage(DRAFT_KEY)
      docs.setData((list) => [doc, ...list.filter((d) => d.id !== doc.id)])
      toast.success(isNew ? 'Document saved.' : 'Changes saved.')
      if (isNew) navigate(`/editor/${doc.id}`, { replace: true })
    } catch (err) {
      toast.error(`Not saved. ${err.message}`)
    } finally {
      setSaving(false)
    }
  }, [saving, title, projectId, toast, navigate, docs, refs.data, citationStyle])

  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') { event.preventDefault(); save() }
      if (event.key === 'Escape' && focusMode && !document.querySelector('dialog[open]')) setFocusMode(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [save, focusMode])

  /* ---------- navigation between documents ---------- */
  const discardOk = async () => !dirty || confirm({
    title: 'Leave without saving?', message: 'This document has changes that have not been saved to your workspace.', confirmLabel: 'Discard changes', danger: true,
  })

  const newDocument = async () => {
    if (!(await discardOk())) return
    removeStorage(DRAFT_KEY)
    setReviewOpen(false)
    resetToBlank()
    navigate('/editor')
    paperRef.current?.focus()
  }

  const openDocument = async (id) => {
    if (id === currentId || !(await discardOk())) return
    removeStorage(DRAFT_KEY)
    setReviewOpen(false)
    navigate(`/editor/${id}`)
  }

  const reviewDocument = async (id) => {
    if (!(await discardOk())) return
    removeStorage(DRAFT_KEY)
    if (id === currentId) {
      const doc = docs.data.find((item) => item.id === id)
      if (doc) loadDocument(doc)
      setReviewOpen(true)
      return
    }
    setReviewAfterLoadId(id)
    navigate(`/editor/${id}`)
  }

  const deleteDocument = async (doc) => {
    const ok = await confirm({ title: `Delete “${doc.title}”?`, message: 'This document will be permanently removed.', confirmLabel: 'Delete document', danger: true })
    if (!ok) return
    try {
      await documentsApi.remove(doc.id)
      docs.setData((list) => list.filter((d) => d.id !== doc.id))
      if (doc.id === currentIdRef.current) { resetToBlank(); navigate('/editor', { replace: true }) }
      toast.success('Document deleted.')
    } catch (err) {
      toast.error(err.message)
    }
  }

  /* ---------- export + AI ---------- */
  const doExport = async (format) => {
    if (!title.trim()) toast.info('Tip: give the document a title so exported files have a useful name.')
    try {
      const source = refreshBibliographyHtml(paperRef.current.getHtml(), refs.data, citationStyle)
      const parsed = new DOMParser().parseFromString(source, 'text/html')
      if (format !== 'txt') {
        const images = Array.from(parsed.querySelectorAll('img[src^="/api/generated-images/"]'))
        for (const image of images) {
          const response = await fetch(image.getAttribute('src'))
          if (!response.ok) throw new Error('A generated image could not be loaded for export.')
          const blob = await response.blob()
          const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader()
            reader.onerror = () => reject(new Error('A generated image could not be prepared for export.'))
            reader.onload = () => resolve(String(reader.result))
            reader.readAsDataURL(blob)
          })
          image.setAttribute('src', dataUrl)
        }
      }
      const message = exportDocument({
        format,
        title: title.trim() || 'research-draft',
        html: parsed.body.innerHTML,
        setup,
      })
      toast.success(message)
    } catch (error) {
      toast.error(`Export failed. ${error.message}`)
    }
  }

  const openAssistant = () => {
    setAiSelection(cmd.selectedText())
    setAiSelectionHtml(cmd.selectedHtml())
    setAiOpen(true)
  }
  const insertSuggestion = (text) => { cmd.collapseToEnd(); cmd.insertHtml(aiContentToHtml(text)) }
  const replaceSelection = (text) => cmd.insertHtml(aiContentToHtml(text))
  const applyRichEdit = (html, replaceSelected) => {
    const safeHtml = sanitizeHtml(html)
    if (replaceSelected) cmd.insertHtml(safeHtml)
    else {
      paperRef.current?.setHtml(safeHtml)
      markDirty()
    }
  }
  const insertGeneratedImage = ({ src, alt }) => {
    const imageHtml = `<figure><img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}"><figcaption>${escapeHtml(alt)}</figcaption></figure>`
    cmd.collapseToEnd()
    cmd.insertHtml(imageHtml)
  }
  const appendGeneratedText = useCallback((text) => paperRef.current?.appendHtml(aiContentToHtml(text)), [])
  const createSummaryDoc = async (text) => {
    try {
      const doc = await documentsApi.create({ title: `Summary: ${title.trim() || 'Untitled'}`.slice(0, 200), content: toStoredContent(aiContentToHtml(text)), projectId })
      docs.setData((list) => [doc, ...list])
      toast.success('Summary saved as a new document.')
    } catch (err) {
      toast.error(err.message)
    }
  }
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); toast.success('Copied.') } catch { toast.error('Your browser blocked copying.') }
  }

  const status = saving ? 'Saving…' : dirty ? 'Unsaved changes' : savedAt ? `Saved ${relativeTimeInline(savedAt)}` : 'New document'

  return (
    <div className={`editor-page${focusMode ? ' is-focus' : ''}`}>
      {!focusMode && (
        <header className="editor-heading">
          <div>
            <h1>Documents</h1>
            <p>Write, format and cite in one place. Your work is saved to your workspace.</p>
          </div>
          <Button icon="plus" onClick={newDocument}>New document</Button>
        </header>
      )}

      {docs.error && <ErrorMessage onRetry={docs.reload}>{docs.error}</ErrorMessage>}

      {recovery && (
        <div className="editor-recovery" role="alert">
          <p><strong>Unsaved draft found.</strong> A recovery copy{recovery.title ? ` of “${recovery.title}”` : ''} was kept from {relativeTimeInline(new Date(recovery.savedAt).toISOString())}.</p>
          <div><Button size="sm" variant="primary" onClick={restoreDraft}>Restore draft</Button><Button size="sm" onClick={discardDraft}>Discard</Button></div>
        </div>
      )}

      <section className="editor-card" aria-label="Document editor">
        <div className="editor-titlebar">
          <input ref={titleRef} className="editor-title" aria-label="Document title" placeholder="Untitled document" maxLength={200}
            readOnly={reviewOpen}
            value={title} onChange={(e) => { setTitle(e.target.value); setDirty(true); setRevision((r) => r + 1) }} />
          {!focusMode && !reviewOpen && <ProjectSelect label="" value={projectId} className="editor-project" aria-label="Research project" emptyLabel="No project"
            onChange={(id) => { setProjectId(id); setDirty(true) }} />}
          <span className={`editor-status-text${dirty ? ' is-dirty' : ''}`} role="status">{status}</span>
          {!reviewOpen && <div className="editor-actions">
            <Button icon="assistant" onClick={openAssistant}>AI writing</Button>
            <Button icon="download" onClick={() => setExportOpen(true)}>Export</Button>
            <Button icon="link" onClick={() => setShareOpen(true)} disabled={!currentId || dirty} title={dirty ? 'Save your changes before sharing.' : undefined}>Share</Button>
            <Button variant="primary" onClick={save} loading={saving}>Save</Button>
          </div>}
        </div>

        {!focusMode && !reviewOpen && (
          <Ribbon cmd={cmd} setup={setup} onSetup={update} references={refs.data} citationStyle={citationStyle}
            onCitationStyleChange={(style) => { setCitationStyle(style); saveCitationStyle(style) }}
            getDocumentHtml={() => paperRef.current?.getHtml() ?? ''}
            spellcheck={settings.spellcheck}
            onSpellcheck={(spellcheck) => update({ spellcheck })} zoom={zoom} onZoom={setZoom} focusMode={focusMode}
            onFocusMode={setFocusMode} words={metrics.words} chars={metrics.chars} />
        )}

        {reviewOpen && currentId ? (
          <DocumentReview
            document={docs.data.find((doc) => doc.id === currentId)}
            onClose={() => setReviewOpen(false)}
            onAccepted={(accepted) => {
              setTitle(accepted.title)
              setSavedAt(accepted.updatedAt)
              setDirty(false)
              setRevision((value) => value + 1)
              docs.setData((list) => list.map((item) => item.id === currentId ? { ...item, ...accepted } : item))
            }}
          />
        ) : (
          <>
            <DocumentPaper ref={paperRef} editableRef={editableRef} geometry={geometry} zoom={zoom} spellcheck={settings.spellcheck}
              onInput={markDirty} onMetrics={onMetrics} />

            <EditorStatusBar words={metrics.words} chars={metrics.chars} pages={metrics.pages} caretPage={cmd.caretPage}
              pageLabel={geometry.label} orientation={geometry.landscape ? 'Landscape' : 'Portrait'} />
          </>
        )}
      </section>

      {focusMode && <Button className="editor-exit-focus" icon="minimize" onClick={() => setFocusMode(false)}>Exit focus mode</Button>}

      {!focusMode && (
        <SavedDocuments
          documents={docs.data}
          loading={docs.loading}
          activeId={currentId}
          onOpen={openDocument}
          onReview={reviewDocument}
          onDelete={deleteDocument}
        />
      )}

      <WritingAssistantDialog open={aiOpen} onClose={() => setAiOpen(false)} selection={aiSelection}
        selectionHtml={aiSelectionHtml} getDocumentText={() => paperRef.current?.getText() ?? ''}
        getDocumentHtml={() => paperRef.current?.getHtml() ?? ''} onInsert={insertSuggestion} onReplace={replaceSelection}
        onApplyEdit={applyRichEdit} onInsertImage={insertGeneratedImage}
        onAppend={appendGeneratedText} getPageCount={() => paperRef.current?.getPageCount() ?? 1}
        onSummaryDocument={createSummaryDoc} onCopy={copy} />
      <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} onExport={doExport} />
      <ShareDialog
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        documentId={currentId}
        documentTitle={title}
      />
      {confirmDialog}
    </div>
  )
}
