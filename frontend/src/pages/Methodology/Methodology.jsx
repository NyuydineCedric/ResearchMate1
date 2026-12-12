import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { documentsApi, methodologiesApi, projectsApi } from '../../api'
import Button from '../../components/ui/Button/Button'
import EmptyState from '../../components/ui/EmptyState/EmptyState'
import { SelectField, TextareaField, TextField } from '../../components/ui/Field/Field'
import { Markdown } from '../../components/ui/Markdown/Markdown'
import PageHeader from '../../components/ui/PageHeader/PageHeader'
import { ErrorMessage, Skeleton } from '../../components/ui/Spinner/Spinner'
import { useProjects } from '../../context/ProjectsContext'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../hooks/useConfirm'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { aiContentToHtml, escapeHtml, toStoredContent } from '../../utils/richText'
import { exportDocument } from '../Editor/exportDocument'
import { pageGeometry } from '../Editor/pageSetup'
import './Methodology.css'

const EMPTY_INFORMATION = {
  topic: '',
  background: '',
  problem: '',
  objectives: '',
  questions: '',
  hypotheses: '',
  location: '',
  targetPopulation: '',
  populationSize: '',
  confidenceLevel: '',
  marginOfError: '',
  expectedProportion: '',
}

const SECTION_DEFINITIONS = [
  { key: 'approach', label: 'Research approach' },
  { key: 'design', label: 'Research design and justification' },
  { key: 'population', label: 'Study population' },
  { key: 'sampleSize', label: 'Sample size and calculation' },
  { key: 'sampling', label: 'Sampling technique' },
  { key: 'dataCollection', label: 'Data collection methods' },
  { key: 'instruments', label: 'Research instruments' },
  { key: 'variables', label: 'Independent and dependent variables' },
  { key: 'analysis', label: 'Data analysis techniques' },
  { key: 'validityReliability', label: 'Validity and reliability' },
  { key: 'ethics', label: 'Ethical considerations' },
]

const EMPTY_SECTIONS = Object.fromEntries([
  ...SECTION_DEFINITIONS.map(({ key }) => [key, '']),
  ['missingInformation', []],
])

function chapterHtml(information, sections) {
  const content = SECTION_DEFINITIONS
    .map(({ key, label }, index) => {
      const section = sections[key]?.trim()
      return section
        ? `<h2>3.${index + 1} ${escapeHtml(label)}</h2>${aiContentToHtml(section)}`
        : ''
    })
    .join('')
  return `<h1>CHAPTER THREE</h1><h2>RESEARCH METHODOLOGY</h2><p><strong>Research topic:</strong> ${escapeHtml(information.topic)}</p>${content}`
}

function ChatMessage({ message }) {
  return (
    <article className={`methodology-message is-${message.role}`}>
      <strong>{message.role === 'user' ? 'You' : 'Methodology assistant'}</strong>
      {message.role === 'user' ? <p>{message.content}</p> : <Markdown text={message.content} />}
    </article>
  )
}

export default function Methodology() {
  useDocumentTitle('AI Research Methodology Assistant')
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const requestedProjectId = Number(searchParams.get('projectId'))
  const workspaceProjectId = Number.isSafeInteger(requestedProjectId) && requestedProjectId > 0
    ? requestedProjectId
    : null
  const toast = useToast()
  const { projects } = useProjects()
  const [confirm, confirmDialog] = useConfirm()

  const [information, setInformation] = useState(EMPTY_INFORMATION)
  const [projectResearchContext, setProjectResearchContext] = useState(EMPTY_INFORMATION)
  const [projectId, setProjectId] = useState(workspaceProjectId)
  const [sections, setSections] = useState(EMPTY_SECTIONS)
  const [messages, setMessages] = useState([])
  const [draftId, setDraftId] = useState(null)
  const [drafts, setDrafts] = useState([])
  const [draftsLoading, setDraftsLoading] = useState(true)
  const [draftLoading, setDraftLoading] = useState(false)
  const [projectPrefillLoading, setProjectPrefillLoading] = useState(Boolean(workspaceProjectId))
  const [generating, setGenerating] = useState(false)
  const [generatingSection, setGeneratingSection] = useState('')
  const [saving, setSaving] = useState(false)
  const [transferring, setTransferring] = useState(false)
  const [sending, setSending] = useState(false)
  const [chatText, setChatText] = useState('')
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState('')
  const [chatError, setChatError] = useState('')

  const hasGeneratedContent = useMemo(
    () => SECTION_DEFINITIONS.some(({ key }) => sections[key]?.trim()),
    [sections],
  )

  const reloadDrafts = useCallback(async () => {
    setDraftsLoading(true)
    try {
      setDrafts(await methodologiesApi.list(projectId))
      setError('')
    } catch (cause) {
      setError(cause.message)
    } finally {
      setDraftsLoading(false)
    }
  }, [projectId])

  useEffect(() => { reloadDrafts() }, [reloadDrafts])

  useEffect(() => {
    if (!workspaceProjectId) return undefined
    let active = true
    setProjectPrefillLoading(true)
    projectsApi.workspace(workspaceProjectId)
      .then(async (workspace) => {
        if (!active) return
        setProjectId(workspace.project.id)
        setProjectResearchContext({
          ...EMPTY_INFORMATION,
          ...workspace.researchContext,
        })
        const latestDraftId = workspace.resources.methodologies.latest?.id
        if (latestDraftId) {
          const draft = await methodologiesApi.get(latestDraftId)
          if (!active) return
          setInformation({
            ...EMPTY_INFORMATION,
            ...draft.information,
            ...workspace.researchContext,
          })
          setSections({ ...EMPTY_SECTIONS, ...draft.sections })
          setMessages(draft.messages ?? [])
          setDraftId(draft.id)
        } else {
          setInformation({ ...EMPTY_INFORMATION, ...workspace.researchContext })
        }
        setDirty(false)
      })
      .catch((cause) => {
        if (active) setError(cause.message)
      })
      .finally(() => {
        if (active) setProjectPrefillLoading(false)
      })
    return () => { active = false }
  }, [workspaceProjectId])

  const updateInformation = (field, value) => {
    setInformation((current) => ({ ...current, [field]: value }))
    setDirty(true)
  }

  const canDiscard = async () => !dirty || confirm({
    title: 'Discard unsaved methodology changes?',
    message: 'Your unsaved form, sections and conversation will be lost.',
    confirmLabel: 'Discard changes',
    danger: true,
  })

  const newDraft = async () => {
    if (draftLoading || projectPrefillLoading || generating || generatingSection || saving || transferring || sending) return
    if (!(await canDiscard())) return
    setInformation({ ...EMPTY_INFORMATION, ...projectResearchContext })
    setProjectId(projectId)
    setSections(EMPTY_SECTIONS)
    setMessages([])
    setDraftId(null)
    setChatText('')
    setError('')
    setChatError('')
    setDirty(false)
  }

  const selectProject = async (rawValue) => {
    const nextProjectId = rawValue ? Number(rawValue) : null
    if (nextProjectId === projectId || !(await canDiscard())) return
    setProjectId(nextProjectId)
    setDraftId(null)
    setMessages([])
    setSections(EMPTY_SECTIONS)
    setDirty(false)
    if (!nextProjectId) {
      setProjectResearchContext(EMPTY_INFORMATION)
      setInformation(EMPTY_INFORMATION)
      return
    }

    setProjectPrefillLoading(true)
    setError('')
    try {
      const workspace = await projectsApi.workspace(nextProjectId)
      const context = { ...EMPTY_INFORMATION, ...workspace.researchContext }
      setProjectResearchContext(context)
      const latestDraftId = workspace.resources.methodologies.latest?.id
      if (latestDraftId) {
        const draft = await methodologiesApi.get(latestDraftId)
        setInformation({ ...EMPTY_INFORMATION, ...draft.information, ...context })
        setSections({ ...EMPTY_SECTIONS, ...draft.sections })
        setMessages(draft.messages ?? [])
        setDraftId(draft.id)
      } else {
        setInformation(context)
      }
    } catch (cause) {
      setError(cause.message)
    } finally {
      setProjectPrefillLoading(false)
    }
  }

  const openDraft = async (id) => {
    if (!id || projectPrefillLoading || generating || generatingSection || saving || sending || !(await canDiscard())) return
    setDraftLoading(true)
    setError('')
    try {
      const draft = await methodologiesApi.get(id)
      setInformation({ ...EMPTY_INFORMATION, ...draft.information })
      setProjectId(draft.projectId)
      setSections({ ...EMPTY_SECTIONS, ...draft.sections })
      setMessages(draft.messages ?? [])
      setDraftId(draft.id)
      setDirty(false)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setDraftLoading(false)
    }
  }

  const generateChapter = async () => {
    if (!information.topic.trim()) {
      setError('Enter your research topic before generating a methodology.')
      return
    }
    setGenerating(true)
    setError('')
    try {
      const result = await methodologiesApi.generate(information)
      setSections({ ...EMPTY_SECTIONS, ...result.sections })
      setDirty(true)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setGenerating(false)
    }
  }

  const regenerateSection = async (key) => {
    if (!information.topic.trim()) {
      setError('Enter your research topic before generating a section.')
      return
    }
    setGeneratingSection(key)
    setError('')
    try {
      const result = await methodologiesApi.generateSection(key, information, sections[key] ?? '')
      setSections((current) => ({
        ...current,
        [key]: result.content,
        missingInformation: [...new Set([
          ...(current.missingInformation ?? []),
          ...result.missingInformation,
        ])],
      }))
      setDirty(true)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setGeneratingSection('')
    }
  }

  const saveDraft = async () => {
    if (!projectId) {
      setError('Choose a research project before saving this methodology.')
      return
    }
    if (!information.topic.trim()) {
      setError('Enter a research topic before saving this methodology.')
      return
    }
    setSaving(true)
    setError('')
    const payload = {
      title: information.topic.slice(0, 200),
      projectId,
      information,
      sections,
      messages,
    }
    try {
      const saved = draftId
        ? await methodologiesApi.update(draftId, payload)
        : await methodologiesApi.create(payload)
      setDraftId(saved.id)
      setDirty(false)
      await reloadDrafts()
      toast.success('Methodology saved to your project.')
    } catch (cause) {
      setError(cause.message)
    } finally {
      setSaving(false)
    }
  }

  const sendFollowUp = async (event) => {
    event.preventDefault()
    const question = chatText.trim()
    if (!question || sending) return
    const submittedAt = new Date().toISOString()
    const userMessage = { role: 'user', content: question, createdAt: submittedAt }
    const chatHistory = messages.slice(-48)
    setMessages([...chatHistory, userMessage])
    setChatText('')
    setSending(true)
    setChatError('')
    try {
      const result = await methodologiesApi.chat(question, information, sections, chatHistory)
      setMessages([
        ...chatHistory,
        userMessage,
        { role: 'assistant', content: result.answer, createdAt: new Date().toISOString() },
      ])
      setDirty(true)
    } catch (cause) {
      setMessages(messages)
      setChatText(question)
      setChatError(cause.message)
    } finally {
      setSending(false)
    }
  }

  const exportChapter = (format) => {
    if (!hasGeneratedContent) return
    try {
      const message = exportDocument({
        format,
        title: `Chapter Three - ${information.topic}`,
        html: chapterHtml(information, sections),
        setup: { pageSize: 'a4', orientation: 'portrait', margins: 'normal' },
      })
      toast.success(message)
    } catch (cause) {
      toast.error(`Export failed. ${cause.message}`)
    }
  }

  const openInEditor = async () => {
    if (!hasGeneratedContent || transferring) return
    setTransferring(true)
    try {
      const document = await documentsApi.create({
        title: `Chapter Three - ${information.topic}`.slice(0, 200),
        content: toStoredContent(chapterHtml(information, sections)),
        projectId,
      })
      toast.success('A document copy was created and opened in the editor.')
      navigate(`/editor/${document.id}`)
    } catch (cause) {
      setError(`Could not transfer the chapter to Documents. ${cause.message}`)
    } finally {
      setTransferring(false)
    }
  }

  return (
    <div className="methodology-page">
      <PageHeader
        title="AI Research Methodology Assistant"
        subtitle="Build and refine a Chapter Three draft grounded in your study details."
        actions={(
          <Button
            icon="plus"
            onClick={newDraft}
            disabled={draftLoading || projectPrefillLoading || generating || Boolean(generatingSection) || saving || transferring || sending}
          >
            New methodology
          </Button>
        )}
      />

      <div className="methodology-draft-bar">
        <SelectField
          label="Saved methodology drafts"
          value=""
          onChange={(event) => openDraft(Number(event.target.value))}
          disabled={draftLoading || projectPrefillLoading || generating || Boolean(generatingSection) || saving || sending || !drafts.length}
        >
          <option value="">{draftsLoading ? 'Loading drafts…' : drafts.length ? 'Open a saved draft' : 'No saved drafts yet'}</option>
          {drafts.map((draft) => (
            <option key={draft.id} value={draft.id}>
              {draft.title}{draft.projectTitle ? ` · ${draft.projectTitle}` : ''}
            </option>
          ))}
        </SelectField>
        {draftId && <span className="methodology-current-draft">Editing saved draft #{draftId}</span>}
        {dirty && <span className="methodology-unsaved" role="status">Unsaved changes</span>}
      </div>

      {error && <ErrorMessage>{error}</ErrorMessage>}
      {draftLoading || projectPrefillLoading ? <Skeleton height="18rem" /> : (
        <section className="methodology-card" aria-labelledby="methodology-input-title">
          <div className="methodology-card-heading">
            <div>
              <h2 id="methodology-input-title">Your research information</h2>
              <p>Share what you know. Leave unknown details blank; the assistant should ask rather than assume.</p>
            </div>
            <SelectField
              label="Research project"
              value={projectId ?? ''}
              optional
              onChange={(event) => selectProject(event.target.value)}
            >
              <option value="">Choose a project to save to</option>
              {projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}
            </SelectField>
          </div>

          <div className="methodology-form-grid">
            <TextField
              label="Research topic or title"
              required
              maxLength={1500}
              value={information.topic}
              onChange={(event) => updateInformation('topic', event.target.value)}
            />
            <TextField
              label="Research location"
              optional
              maxLength={500}
              value={information.location}
              onChange={(event) => updateInformation('location', event.target.value)}
            />
            <TextField
              label="Target population"
              optional
              maxLength={3000}
              value={information.targetPopulation}
              onChange={(event) => updateInformation('targetPopulation', event.target.value)}
            />
            <TextareaField
              label="Background of the study"
              optional
              rows={4}
              maxLength={6000}
              value={information.background}
              onChange={(event) => updateInformation('background', event.target.value)}
            />
            <TextareaField
              label="Statement of the problem"
              optional
              rows={4}
              maxLength={6000}
              value={information.problem}
              onChange={(event) => updateInformation('problem', event.target.value)}
            />
            <TextareaField
              label="Research objectives"
              optional
              hint="Use one objective per line where possible."
              rows={4}
              maxLength={5000}
              value={information.objectives}
              onChange={(event) => updateInformation('objectives', event.target.value)}
            />
            <TextareaField
              label="Research questions"
              optional
              hint="Use one question per line where possible."
              rows={4}
              maxLength={5000}
              value={information.questions}
              onChange={(event) => updateInformation('questions', event.target.value)}
            />
            <TextareaField
              label="Research hypotheses"
              optional
              rows={3}
              maxLength={3000}
              value={information.hypotheses}
              onChange={(event) => updateInformation('hypotheses', event.target.value)}
            />
          </div>

          <details className="methodology-sample-inputs">
            <summary>Optional sample-size assumptions</summary>
            <p>Only provide values you can justify. Without suitable inputs, the assistant should not invent a numeric estimate.</p>
            <div className="methodology-sample-grid">
              <TextField
                label="Known population size"
                optional
                type="number"
                min="1"
                step="1"
                value={information.populationSize}
                onChange={(event) => updateInformation('populationSize', event.target.value)}
              />
              <SelectField
                label="Confidence level"
                optional
                value={information.confidenceLevel}
                onChange={(event) => updateInformation('confidenceLevel', event.target.value)}
              >
                <option value="">Not specified</option>
                <option value="90">90%</option>
                <option value="95">95%</option>
                <option value="99">99%</option>
              </SelectField>
              <TextField
                label="Margin of error (%)"
                optional
                type="number"
                min="0.1"
                max="99.9"
                step="any"
                value={information.marginOfError}
                onChange={(event) => updateInformation('marginOfError', event.target.value)}
              />
              <TextField
                label="Expected proportion (%)"
                optional
                type="number"
                min="0.1"
                max="99.9"
                step="any"
                value={information.expectedProportion}
                onChange={(event) => updateInformation('expectedProportion', event.target.value)}
              />
            </div>
          </details>

          <div className="methodology-form-actions">
            <Button variant="primary" icon="assistant" onClick={generateChapter} loading={generating} disabled={!information.topic.trim() || Boolean(generatingSection)}>
              Generate Chapter Three
            </Button>
            <span>Recommendations are drafts; verify them against your university’s research guidelines.</span>
          </div>
        </section>
      )}

      {sections.missingInformation?.length > 0 && (
        <aside className="methodology-missing" aria-labelledby="methodology-missing-title">
          <h2 id="methodology-missing-title">Details to clarify</h2>
          <p>These details may change the recommended methodology. Add them above and regenerate relevant sections.</p>
          <ul>{sections.missingInformation.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul>
        </aside>
      )}

      {hasGeneratedContent && (
        <>
          <section className="methodology-sections" aria-labelledby="methodology-sections-title">
            <div className="methodology-section-heading">
              <div>
                <h2 id="methodology-sections-title">Chapter Three draft</h2>
                <p>Edit any section directly, or regenerate it using your latest research details.</p>
              </div>
            </div>
            <div className="methodology-section-grid">
              {SECTION_DEFINITIONS.map(({ key, label }, index) => (
                <article className="methodology-section-card" key={key}>
                  <header>
                    <h3>3.{index + 1} {label}</h3>
                    <Button
                      size="sm"
                      icon="refresh"
                      onClick={() => regenerateSection(key)}
                      loading={generatingSection === key}
                      disabled={Boolean(generatingSection) || generating || !information.topic.trim()}
                    >
                      Regenerate
                    </Button>
                  </header>
                  <TextareaField
                    label={`Edit ${label}`}
                    className="methodology-section-editor"
                    rows={9}
                    maxLength={30000}
                    value={sections[key] ?? ''}
                    onChange={(event) => {
                      setSections((current) => ({ ...current, [key]: event.target.value }))
                      setDirty(true)
                    }}
                  />
                </article>
              ))}
            </div>
          </section>

          <section className="methodology-chat" aria-labelledby="methodology-chat-title">
            <div className="methodology-card-heading">
              <div>
                <h2 id="methodology-chat-title">Ask a follow-up question</h2>
                <p>The assistant can explain its recommendations or discuss your current draft.</p>
              </div>
            </div>
            <div className="methodology-chat-messages" role="log" aria-live="polite">
              {messages.length ? messages.map((message, index) => (
                <ChatMessage key={`${message.createdAt}-${index}`} message={message} />
              )) : (
                <EmptyState compact icon="assistant" title="Continue the discussion" message="Ask why a design fits, what information is missing, or how to adapt a section." />
              )}
              {sending && <p className="methodology-chat-status" role="status">The assistant is responding…</p>}
            </div>
            {chatError && <p className="methodology-error" role="alert">{chatError}</p>}
            <form className="methodology-chat-form" onSubmit={sendFollowUp}>
              <TextareaField
                label="Your question"
                maxLength={4000}
                rows={2}
                value={chatText}
                onChange={(event) => setChatText(event.target.value)}
                placeholder="Ask a follow-up about this methodology…"
              />
              <Button type="submit" variant="primary" icon="send" loading={sending} disabled={!chatText.trim()}>
                Ask
              </Button>
            </form>
          </section>

          <footer className="methodology-actions">
            <Button
              variant="primary"
              onClick={saveDraft}
              loading={saving}
              disabled={!projectId || !information.topic.trim() || draftLoading || projectPrefillLoading || generating || Boolean(generatingSection) || sending || transferring}
            >
              Save to Project
            </Button>
            <Button icon="download" onClick={() => exportChapter('doc')}>Export Word</Button>
            <Button icon="download" onClick={() => exportChapter('pdf')}>Export PDF</Button>
            <Button icon="editor" onClick={openInEditor} loading={transferring} disabled={transferring}>
              Open in document editor
            </Button>
            {!projectId && <span>Choose a project above to save this draft.</span>}
          </footer>
        </>
      )}
      {!hasGeneratedContent && !generating && !draftLoading && (
        <EmptyState compact icon="references" title="Your methodology draft will appear here" message="Add your study details, then generate Chapter Three or ask a question in the AI assistant." />
      )}
      {confirmDialog}
    </div>
  )
}
