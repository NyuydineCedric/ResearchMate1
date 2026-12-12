import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { questionnairesApi } from '../../api'
import ProjectSelect from '../../components/shared/ProjectSelect/ProjectSelect'
import Button from '../../components/ui/Button/Button'
import EmptyState from '../../components/ui/EmptyState/EmptyState'
import { TextField } from '../../components/ui/Field/Field'
import PageHeader from '../../components/ui/PageHeader/PageHeader'
import { ErrorMessage } from '../../components/ui/Spinner/Spinner'
import { useToast } from '../../context/ToastContext'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import { useConfirm } from '../../hooks/useConfirm'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useFetch } from '../../hooks/useFetch'
import { downloadFile, safeFileName } from '../../utils/download'
import AiGeneratePanel from './AiGeneratePanel'
import { buildResponsesCsv } from './csvExport'
import QuestionEditor from './QuestionEditor'
import QuestionnaireList from './QuestionnaireList'
import {
  draftSignature, emptyDraft, fromApiItems, fromApiQuestionnaire, newItem, toApiItems, validateDraft,
} from './questionnaireModel'
import ResponseFormModal from './ResponseFormModal'
import ResponsesPanel from './ResponsesPanel'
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

  const dirty = useMemo(() => draftSignature(draft) !== baseline, [draft, baseline])
  useBeforeUnload(dirty)

  const saved = draft.id ? list.data.find((q) => q.id === draft.id) : null
  const responses = useFetch(() => (draft.id ? questionnairesApi.responses(draft.id) : Promise.resolve([])), [draft.id], { initialData: [] })

  const load = useCallback((draftValue) => {
    setDraft(draftValue)
    setBaseline(draftSignature(draftValue))
    setFormError('')
  }, [])

  // Load the questionnaire named in the URL once the list is available.
  useEffect(() => {
    if (list.loading || !questionnaireId) return
    const found = listRef.current.find((q) => q.id === Number(questionnaireId))
    if (found) load(fromApiQuestionnaire(found))
    else navigate('/questionnaires', { replace: true })
  }, [questionnaireId, list.loading, load, navigate])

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

  const patchItem = (key, patch) => setDraft((d) => ({ ...d, items: d.items.map((i) => (i.key === key ? { ...i, ...patch } : i)) }))
  const addItem = () => setDraft((d) => ({ ...d, items: [...d.items, newItem()] }))
  const removeItem = (key) => setDraft((d) => ({ ...d, items: d.items.filter((i) => i.key !== key) }))
  const duplicateItem = (key) => setDraft((d) => {
    const at = d.items.findIndex((i) => i.key === key)
    const copy = { ...d.items[at], key: newItem().key }
    return { ...d, items: [...d.items.slice(0, at + 1), copy, ...d.items.slice(at + 1)] }
  })
  const moveItem = (key, delta) => setDraft((d) => {
    const from = d.items.findIndex((i) => i.key === key)
    const to = from + delta
    if (to < 0 || to >= d.items.length) return d
    const items = [...d.items]
    ;[items[from], items[to]] = [items[to], items[from]]
    return { ...d, items }
  })

  const handleGenerated = async (generated) => {
    if (draft.items.length && !(await confirm({ title: 'Replace your current questions?', message: 'The AI draft will replace the questions in the builder. Saved versions are not affected until you save.', confirmLabel: 'Replace questions' }))) return
    setDraft((d) => ({ ...d, title: d.title.trim() ? d.title : generated.title, items: fromApiItems(generated.items) }))
    setShowAi(false)
    toast.success('Draft ready. Review and edit each question, then save.')
  }

  const save = async () => {
    const problem = validateDraft(draft)
    if (problem) { setFormError(problem); return }
    setSaving(true)
    setFormError('')
    const payload = { title: draft.title.trim(), projectId: draft.projectId, items: toApiItems(draft.items) }
    try {
      const result = draft.id ? await questionnairesApi.update(draft.id, payload) : await questionnairesApi.create(payload)
      const previousCount = list.data.find((q) => q.id === result.id)?.responseCount ?? 0
      const record = { ...result, responseCount: previousCount }
      list.setData((current) => (draft.id ? current.map((q) => (q.id === record.id ? record : q)) : [record, ...current]))
      load(fromApiQuestionnaire(record))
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

  const exportResponses = () => {
    downloadFile(`${safeFileName(draft.title, 'questionnaire')}-responses.csv`, buildResponsesCsv(responses.data), 'text/csv')
    toast.success('Responses exported as CSV.')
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


    // In Questionnaire.jsx, replace the whole `return ( ... )` at the end of the component with this.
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

            <div className="q-body">
              <div className="q-body-head">
                <h2>Questions{draft.items.length > 0 && <span>{draft.items.length}</span>}</h2>
                <Button icon="assistant" onClick={() => setShowAi((v) => !v)} aria-expanded={showAi}>
                  {showAi ? 'Close AI drafting' : 'Draft with AI'}
                </Button>
              </div>

              {showAi && <AiGeneratePanel projectId={draft.projectId} onGenerated={handleGenerated} />}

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
                      onChange={(patch) => patchItem(item.key, patch)} onMove={(d) => moveItem(item.key, d)}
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
              <Button variant="primary" onClick={save} loading={saving} disabled={!draft.id && !draft.title.trim() && !draft.items.length}>
                {draft.id ? 'Save changes' : 'Save questionnaire'}
              </Button>
            </div>
          </div>

          {draft.id && saved && (
            <ResponsesPanel questionnaire={saved} responses={responses.data} loading={responses.loading && !responses.data.length}
              disabled={dirty} onPreview={() => setPreviewing(true)} onExport={exportResponses} onAnalyze={analyse} analyzing={analyzing} />
          )}
        </div>
      </div>

      <ResponseFormModal open={previewing} questionnaire={saved} onClose={() => setPreviewing(false)} onSubmitted={onSubmitted} />
      {confirmDialog}
    </div>
  )
}
  

