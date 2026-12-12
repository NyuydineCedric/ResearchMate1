import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { datasetsApi, questionnairesApi } from '../../api'
import ProjectSelect from '../../components/shared/ProjectSelect/ProjectSelect'
import Button from '../../components/ui/Button/Button'
import EmptyState from '../../components/ui/EmptyState/EmptyState'
import { TextareaField, TextField, Toggle } from '../../components/ui/Field/Field'
import PageHeader from '../../components/ui/PageHeader/PageHeader'
import { ErrorMessage } from '../../components/ui/Spinner/Spinner'
import { useToast } from '../../context/ToastContext'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import { useConfirm } from '../../hooks/useConfirm'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useFetch } from '../../hooks/useFetch'
import { downloadBlob, downloadFile, safeFileName } from '../../utils/download'
import AiGeneratePanel from './AiGeneratePanel'
import QuestionEditor from './QuestionEditor'
import QuestionnaireList from './QuestionnaireList'
import {
  draftSignature, emptyDraft, fromApiItems, fromApiQuestionnaire, newItem, toApiItems,
  toApiSettings, validateDraft,
} from './questionnaireModel'
import ResponseFormModal from './ResponseFormModal'
import ResponsesPanel from './ResponsesPanel'
import QuestionnaireSharePanel from './QuestionnaireSharePanel'
import { questionnaireToDocumentHtml } from './questionnaireDocument'
import './Questionnaire.css'

export default function Questionnaire() {
  useDocumentTitle('Questionnaires')
  const { questionnaireId } = useParams()
  const [searchParams] = useSearchParams()
  const requestedProjectId = Number(searchParams.get('projectId'))
  const workspaceProjectId = Number.isSafeInteger(requestedProjectId) && requestedProjectId > 0
    ? requestedProjectId
    : null
  const navigate = useNavigate()
  const toast = useToast()
  const [confirm, confirmDialog] = useConfirm()

  const list = useFetch(() => questionnairesApi.list(), [], { initialData: [] })
  const visibleQuestionnaires = useMemo(
    () => workspaceProjectId
      ? list.data.filter((questionnaire) => questionnaire.projectId === workspaceProjectId)
      : list.data,
    [list.data, workspaceProjectId],
  )
  const listRef = useRef(list.data)
  listRef.current = list.data

  const [draft, setDraft] = useState(() => emptyDraft(workspaceProjectId))
  const [baseline, setBaseline] = useState(() => draftSignature(emptyDraft(workspaceProjectId)))
  const [showAi, setShowAi] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [previewing, setPreviewing] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [validating, setValidating] = useState(false)
  const [validation, setValidation] = useState(null)
  const dragKey = useRef(null)

  const dirty = useMemo(() => draftSignature(draft) !== baseline, [draft, baseline])
  useBeforeUnload(dirty)

  const saved = draft.id ? list.data.find((q) => q.id === draft.id) : null
  const responses = useFetch(() => (draft.id ? questionnairesApi.responses(draft.id) : Promise.resolve([])), [draft.id], { initialData: [] })

  const load = useCallback((draftValue) => {
    setDraft(draftValue)
    setBaseline(draftSignature(draftValue))
    setFormError('')
    setValidation(null)
  }, [])

  // Load the questionnaire named in the URL once the list is available.
  useEffect(() => {
    if (list.loading || !questionnaireId) return
    const found = listRef.current.find((q) => q.id === Number(questionnaireId))
    if (found && (!workspaceProjectId || found.projectId === workspaceProjectId)) load(fromApiQuestionnaire(found))
    else navigate(`/questionnaires${workspaceProjectId ? `?projectId=${workspaceProjectId}` : ''}`, { replace: true })
  }, [questionnaireId, list.loading, load, navigate, workspaceProjectId])

  useEffect(() => {
    if (!draft.id) return undefined
    const timer = window.setInterval(() => {
      responses.reload({ silent: true })
      list.reload({ silent: true })
    }, 10000)
    return () => window.clearInterval(timer)
  }, [draft.id, list.reload, responses.reload])

  const discardOk = async () => {
    if (!dirty) return true
    return confirm({ title: 'Discard unsaved changes?', message: 'Your edits to this questionnaire have not been saved.', confirmLabel: 'Discard changes', danger: true })
  }

  const startNew = async () => {
    if (!(await discardOk())) return
    load(emptyDraft(workspaceProjectId))
    setShowAi(false)
    navigate(`/questionnaires${workspaceProjectId ? `?projectId=${workspaceProjectId}` : ''}`)
  }

  const select = async (id) => {
    if (id === draft.id || !(await discardOk())) return
    navigate(`/questionnaires/${id}${workspaceProjectId ? `?projectId=${workspaceProjectId}` : ''}`)
  }

  const patchItem = (key, patch) => {
    setValidation(null)
    setDraft((d) => ({ ...d, items: d.items.map((i) => (i.key === key ? { ...i, ...patch } : i)) }))
  }
  const addItem = () => {
    setValidation(null)
    setDraft((d) => ({ ...d, items: [...d.items, newItem()] }))
  }
  const removeItem = (key) => {
    setValidation(null)
    setDraft((d) => ({
      ...d,
      items: d.items.filter((i) => i.key !== key).map((item) => (
        item.branchKey === key ? { ...item, branchKey: null, branchEquals: '' } : item
      )),
    }))
  }
  const duplicateItem = (key) => setDraft((d) => {
    const at = d.items.findIndex((i) => i.key === key)
    const copy = { ...d.items[at], key: newItem().key }
    delete copy.id
    return { ...d, items: [...d.items.slice(0, at + 1), copy, ...d.items.slice(at + 1)] }
  })
  const moveItem = (key, delta) => {
    setValidation(null)
    setDraft((d) => {
      const from = d.items.findIndex((i) => i.key === key)
      const to = from + delta
      if (to < 0 || to >= d.items.length) return d
      const items = [...d.items]
      ;[items[from], items[to]] = [items[to], items[from]]
      return { ...d, items }
    })
  }

  const handleGenerated = async (generated) => {
    if (draft.items.length && !(await confirm({ title: 'Replace your current questions?', message: 'The AI draft will replace the questions in the builder. Saved versions are not affected until you save.', confirmLabel: 'Replace questions' }))) return
    setDraft((d) => ({
      ...d,
      title: d.title.trim() ? d.title : generated.title,
      instructions: generated.instructions ?? d.instructions,
      consent: generated.consent ?? d.consent,
      items: fromApiItems(generated.items),
    }))
    setValidation(null)
    setShowAi(false)
    toast.success('Draft ready. Review and edit each question, then save.')
  }

  const save = async () => {
    const problem = validateDraft(draft)
    if (problem) { setFormError(problem); return }
    setSaving(true)
    setFormError('')
    const payload = {
      title: draft.title.trim(),
      projectId: draft.projectId,
      instructions: draft.instructions,
      consent: draft.consent,
      settings: toApiSettings(draft.settings),
      items: toApiItems(draft.items),
    }
    try {
      const result = draft.id ? await questionnairesApi.update(draft.id, payload) : await questionnairesApi.create(payload)
      const previousCount = list.data.find((q) => q.id === result.id)?.responseCount ?? 0
      const record = { ...result, responseCount: result.responseCount ?? previousCount }
      list.setData((current) => (draft.id ? current.map((q) => (q.id === record.id ? record : q)) : [record, ...current]))
      load(fromApiQuestionnaire(record))
      setValidation(null)
      toast.success(draft.id ? 'Questionnaire updated.' : 'Questionnaire saved.')
      if (!draft.id) {
        navigate(`/questionnaires/${record.id}${record.projectId ? `?projectId=${record.projectId}` : ''}`)
      }
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    const ok = await confirm({ title: `Delete “${draft.title}”?`, message: 'The questionnaire and all of its collected responses will be permanently removed. Datasets you already created from it are kept.', confirmLabel: 'Delete questionnaire', danger: true })
    if (!ok) return
    try {
      await questionnairesApi.remove(draft.id)
      list.setData((current) => current.filter((q) => q.id !== draft.id))
      load(emptyDraft(workspaceProjectId))
      navigate(`/questionnaires${workspaceProjectId ? `?projectId=${workspaceProjectId}` : ''}`)
      toast.success('Questionnaire deleted.')
    } catch (err) {
      toast.error(err.message)
    }
  }

  const exportJson = () => {
    const body = { title: draft.title.trim(), items: toApiItems(draft.items) }
    downloadFile(`${safeFileName(draft.title, 'questionnaire')}.json`, JSON.stringify(body, null, 2), 'application/json')
  }

  const exportResponseReport = async (format) => {
    setAnalyzing(true)
    try {
      const dataset = await questionnairesApi.toDataset(draft.id)
      const file = format === 'pdf'
        ? await datasetsApi.exportReportPdf(dataset.id)
        : await datasetsApi.exportPrepared(dataset.id, { format, missing: 'keep', dropDuplicates: false })
      downloadBlob(file.filename, file.blob)
      toast.success(`${format === 'xlsx' ? 'Excel' : format.toUpperCase()} response report downloaded.`)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setAnalyzing(false)
    }
  }

  const analyse = async () => {
    setAnalyzing(true)
    try {
      const dataset = await questionnairesApi.toDataset(draft.id)
      toast.success('Responses are ready to analyse.')
      navigate(`/analysis/${dataset.id}${dataset.projectId ? `?projectId=${dataset.projectId}` : ''}`)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setAnalyzing(false)
    }
  }

  const onSubmitted = (count) => {
    toast.success('Response saved.')
    responses.reload({ silent: true })
    list.setData((current) => current.map((q) => (q.id === draft.id ? { ...q, responseCount: count } : q)))
  }

  const validateQuestions = async () => {
    setValidating(true)
    setFormError('')
    try {
      const result = await questionnairesApi.validate({
        title: draft.title,
        projectId: draft.projectId,
        instructions: draft.instructions,
        consent: draft.consent,
        items: toApiItems(draft.items),
      })
      setValidation(result)
    } catch (err) {
      setFormError(err.message)
    } finally {
      setValidating(false)
    }
  }

  const applySuggestion = (finding) => {
    if (!finding.questionId) return
    const index = toApiItems(draft.items).findIndex((item) => item.id === finding.questionId)
    if (!draft.items[index]) return
    setDraft((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => (
        itemIndex === index ? { ...item, prompt: finding.suggestion } : item
      )),
    }))
    toast.success('Suggested wording applied. Review it before saving.')
  }

  const reorderItem = (sourceKey, targetKey) => {
    if (!sourceKey || sourceKey === targetKey) return
    setDraft((current) => {
      const from = current.items.findIndex((item) => item.key === sourceKey)
      const to = current.items.findIndex((item) => item.key === targetKey)
      if (from < 0 || to < 0) return current
      const items = [...current.items]
      const [moved] = items.splice(from, 1)
      items.splice(to, 0, moved)
      return { ...current, items }
    })
  }

  const sendToEditor = () => {
    const title = draft.title.trim() || 'Research questionnaire'
    const html = questionnaireToDocumentHtml({
      title,
      instructions: draft.instructions,
      consent: draft.consent,
      items: toApiItems(draft.items),
    })
    navigate('/editor', {
      state: {
        questionnaireDraft: {
          title: `${title} - Print-ready questionnaire`.slice(0, 200),
          html,
          projectId: draft.projectId,
        },
      },
    })
  }

  return (
    <div className="questionnaire-page">
      <PageHeader
        title="Questionnaires"
        subtitle="Design a survey for one of your projects, collect responses, then send them to analysis."
        actions={<Button variant="primary" icon="plus" onClick={startNew}>New questionnaire</Button>}
      />
      {list.error && <ErrorMessage onRetry={list.reload}>{list.error}</ErrorMessage>}

      <div className="q-layout">
        <aside className="q-side">
          <h2 className="q-side-title">Saved questionnaires</h2>
          <QuestionnaireList questionnaires={visibleQuestionnaires} loading={list.loading && !visibleQuestionnaires.length} activeId={draft.id} onSelect={select} />
        </aside>

        <div className="q-main">
          <div className="q-editor">
            <section className="q-details" aria-label="Questionnaire details">
              <TextField label="Title" value={draft.title} maxLength={200} placeholder="e.g. Student study habits survey"
                onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))} />
              <ProjectSelect value={draft.projectId} onChange={(projectId) => setDraft((d) => ({ ...d, projectId }))} />
            </section>
            <section className="q-guidance" aria-label="Participant instructions and privacy">
              <TextareaField label="Participant instructions" rows={3} maxLength={5000}
                value={draft.instructions} placeholder="Explain how to complete the questionnaire."
                onChange={(event) => setDraft((d) => ({ ...d, instructions: event.target.value }))} />
              <TextareaField label="Consent statement" rows={3} maxLength={5000}
                value={draft.consent} placeholder="Explain the study, voluntary participation, and how responses will be used."
                onChange={(event) => setDraft((d) => ({ ...d, consent: event.target.value }))} />
            </section>
            <section className="q-settings" aria-label="Response settings">
              <h2>Response settings</h2>
              <div className="q-settings-grid">
                <Toggle label="Anonymous responses" description="Do not store respondent name or email."
                  checked={draft.settings.anonymous}
                  onChange={(anonymous) => setDraft((d) => ({ ...d, settings: { ...d.settings, anonymous } }))} />
                <Toggle label="Prevent repeat submissions" description="Uses a private browser cookie; it is not a guaranteed identity check."
                  checked={draft.settings.preventDuplicates}
                  onChange={(preventDuplicates) => setDraft((d) => ({ ...d, settings: { ...d.settings, preventDuplicates } }))} />
                <TextField label="Response limit" type="number" min="1" max="100000" value={draft.settings.responseLimit}
                  placeholder="No limit" onChange={(event) => setDraft((d) => ({ ...d, settings: { ...d.settings, responseLimit: event.target.value } }))} />
                <TextField label="Deadline" type="date" value={draft.settings.deadline}
                  onChange={(event) => setDraft((d) => ({ ...d, settings: { ...d.settings, deadline: event.target.value } }))} />
              </div>
            </section>

            <div className="q-body">
              <div className="q-body-head">
                <h2>Questions{draft.items.length > 0 && <span>{draft.items.length}</span>}</h2>
                <div className="q-tools">
                  <Button icon="analysis" loading={validating} disabled={!draft.items.length}
                    onClick={validateQuestions}>Review with AI</Button>
                  <Button icon="assistant" onClick={() => setShowAi((v) => !v)} aria-expanded={showAi}>
                    {showAi ? 'Close AI drafting' : 'Draft with AI'}
                  </Button>
                </div>
              </div>

              {showAi && <AiGeneratePanel projectId={draft.projectId} onGenerated={handleGenerated} />}
              {validation && (
                <section className="q-validation" aria-label="AI questionnaire review">
                  <h3>AI review</h3>
                  <p>{validation.summary}</p>
                  {validation.findings.map((finding, index) => (
                    <article key={`${finding.questionId}-${finding.category}-${index}`} className={`q-finding is-${finding.severity}`}>
                      <strong>{finding.category}{finding.questionId ? ` · Question ${finding.questionId}` : ''}</strong>
                      <p>{finding.issue}</p>
                      <p><span>Suggestion:</span> {finding.suggestion}</p>
                      {finding.questionId && <Button size="sm" onClick={() => applySuggestion(finding)}>Apply suggestion</Button>}
                    </article>
                  ))}
                  {validation.objectiveCoverage?.length > 0 && (
                    <div className="q-coverage">
                      <h4>Objective alignment</h4>
                      {validation.objectiveCoverage.map((coverage, index) => (
                        <p key={`${coverage.objective}-${index}`}><strong>{coverage.objective}</strong>: {coverage.note}</p>
                      ))}
                    </div>
                  )}
                  <p className="field-hint">AI feedback is advisory. Verify questions and consent language against your supervisor and university guidelines.</p>
                </section>
              )}

              {draft.items.length === 0 ? (
                <div className="q-empty">
                  <EmptyState compact icon="questionnaire" title="No questions yet"
                    message="Write your first question, or use Draft with AI to get a draft you can edit."
                    action={<Button variant="primary" icon="plus" onClick={addItem}>Add question</Button>} />
                </div>
              ) : (
                <div className="q-items">
                  {draft.items.map((item, index) => (
                    <QuestionEditor key={item.key} item={item} index={index} total={draft.items.length}
                      previousItems={draft.items.slice(0, index)}
                      onChange={(patch) => patchItem(item.key, patch)} onMove={(d) => moveItem(item.key, d)}
                      onDragStart={(key) => { dragKey.current = key }}
                      onDrop={(key) => { reorderItem(dragKey.current, key); dragKey.current = null }}
                      onDuplicate={() => duplicateItem(item.key)} onRemove={() => removeItem(item.key)} />
                  ))}
                  <Button icon="plus" onClick={addItem} className="q-add">Add question</Button>
                </div>
              )}

              {saved && saved.responseCount > 0 && dirty && (
                <p className="q-note">This questionnaire already has responses. Each response keeps the questions as they were when it was submitted, so editing won’t change earlier answers.</p>
              )}
            </div>

            <div className="q-actionbar" role="toolbar" aria-label="Questionnaire actions">
              <p className={`q-status${dirty ? ' is-dirty' : ''}`} role="status">
                {formError ? <span className="q-error">{formError}</span> : dirty ? 'Unsaved changes' : draft.id ? 'All changes saved' : 'Not saved yet'}
              </p>
              {draft.id && <Button variant="ghost" icon="trash" onClick={remove}>Delete</Button>}
              {draft.items.length > 0 && <Button variant="ghost" icon="download" onClick={exportJson}>Export JSON</Button>}
              {draft.items.length > 0 && <Button variant="ghost" icon="file" onClick={sendToEditor}>Send to Document Editor</Button>}
              <Button variant="primary" onClick={save} loading={saving} disabled={!draft.id && !draft.title.trim() && !draft.items.length}>
                {draft.id ? 'Save changes' : 'Save questionnaire'}
              </Button>
            </div>
          </div>

          {draft.id && saved && (
            <ResponsesPanel questionnaire={saved} responses={responses.data} loading={responses.loading && !responses.data.length}
              disabled={dirty} onPreview={() => setPreviewing(true)} onExport={exportResponseReport}
              onAnalyze={analyse} analyzing={analyzing} />
          )}
          {draft.id && saved && <QuestionnaireSharePanel questionnaire={saved} />}
        </div>
      </div>

      <ResponseFormModal open={previewing} questionnaire={saved} onClose={() => setPreviewing(false)} onSubmitted={onSubmitted} />
      {confirmDialog}
    </div>
  )
}
  

