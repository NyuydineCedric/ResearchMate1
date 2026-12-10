import { useRef, useState } from 'react'
import { writingApi } from '../../api'
import Button from '../../components/ui/Button/Button'
import Modal from '../../components/ui/Modal/Modal'
import { Textarea, TextField } from '../../components/ui/Field/Field'
import { fileToBase64 } from '../../utils/files'
import { aiContentToHtml, countWords, sanitizeHtml } from '../../utils/richText'
import './WritingAssistantDialog.css'

const MAX_REFERENCE_FILES = 5
const MAX_REFERENCE_FILE_BYTES = 6_000_000
const MAX_REFERENCE_CONTEXT_CHARS = 55_000

function referenceContextText(references) {
  return references.map((reference) => (
    `Sample document: ${reference.fileName}${reference.truncated ? ' (text truncated)' : ''}\n${reference.text}`
  )).join('\n\n')
}

const ACTIONS = [
  { id: 'draft', label: 'Write', help: 'Write what you describe, in the form you request', needs: 'prompt' },
  { id: 'long-project', label: 'Long project', help: 'Build a book or project in sections', needs: 'prompt' },
  { id: 'edit', label: 'Edit document', help: 'Apply formatting and revision instructions', needs: 'source' },
  { id: 'image', label: 'Generate image', help: 'Create an illustration for your document', needs: 'prompt' },
  { id: 'outline', label: 'Outline', help: 'Structure an idea or section', needs: 'prompt' },
  { id: 'brainstorm', label: 'Brainstorm', help: 'Angles and ideas to explore', needs: 'prompt' },
  { id: 'continue', label: 'Continue', help: 'Carry on from your text', needs: 'source' },
  { id: 'improve', label: 'Improve', help: 'Clearer flow, same meaning', needs: 'source' },
  { id: 'academic-tone', label: 'Academic tone', help: 'More measured and formal', needs: 'source' },
  { id: 'proofread', label: 'Proofread', help: 'Fix spelling and grammar only', needs: 'source' },
  { id: 'summarize', label: 'Summarise', help: 'Condense without adding claims', needs: 'source' },
]

export default function WritingAssistantDialog({ open, onClose, ...props }) {
  const [project, setProject] = useState(null)
  const [projectBusy, setProjectBusy] = useState(false)
  const [projectError, setProjectError] = useState('')
  const pauseRequested = useRef(false)

  const currentPages = () => {
    const text = props.getDocumentText()
    return text.trim() ? props.getPageCount() : 0
  }

  const runProject = async (prompt, targetPages, referenceText) => {
    if (projectBusy || (!project && (!prompt.trim() || !Number.isInteger(targetPages) || targetPages < 1))) return
    pauseRequested.current = false
    setProjectBusy(true)
    setProjectError('')
    let active = project
    try {
      if (!active) {
        active = {
          prompt: prompt.trim(),
          targetPages,
          basePages: currentPages(),
          pagesAdded: 0,
          nextSection: 1,
          outline: '',
        }
        setProject(active)
      }

      if (!active.outline) {
        const outline = await writingApi.suggest({
          action: 'outline',
          referenceText,
          prompt: [
            `Create a concise, coherent outline for a complete long-form project intended to fill at least ${active.targetPages} formatted pages.`,
            'Organize it into major parts and chapters with brief descriptions. Return only the outline; do not write the chapters yet.',
            `Project instructions: ${active.prompt}`,
          ].join('\n\n'),
        })
        active = { ...active, outline }
        setProject(active)
      }

      while (!pauseRequested.current && active.pagesAdded < active.targetPages) {
        const precedingText = props.getDocumentText().slice(-7000)
        const sectionPrompt = [
          `Write installment ${active.nextSection} of a complete long-form project intended to reach at least ${active.targetPages} formatted pages.`,
          'Use the outline and project instructions below. Continue the project in order, do not repeat earlier material, and write polished content rather than advice about writing.',
          'For this installment, write approximately 1,200 to 1,500 words (about three pages). Include a suitable section heading. The final installment may be shorter.',
          `Project instructions: ${active.prompt}`,
          `Project outline:\n${active.outline}`,
          'Continue naturally from the supplied preceding text. Do not invent citations or research results; flag claims that require source verification rather than fabricating references.',
        ].join('\n\n')
        const text = await writingApi.suggest({
          action: 'draft',
          prompt: sectionPrompt,
          sourceText: precedingText,
          referenceText,
        })
        props.onAppend(text)

        const pagesAdded = Math.max(0, currentPages() - active.basePages)
        active = { ...active, pagesAdded, nextSection: active.nextSection + 1 }
        setProject(active)
      }

      if (active.pagesAdded >= active.targetPages) {
        setProjectError('')
      } else {
        setProjectError('')
      }
    } catch (error) {
      setProjectError(error.message)
    } finally {
      setProjectBusy(false)
    }
  }

  const requestClose = () => {
    if (!projectBusy) onClose()
  }

  const discardProject = () => {
    if (!projectBusy) {
      setProject(null)
      setProjectError('')
    }
  }

  return (
    <Modal open={open} onClose={requestClose} size="lg" title="AI writing assistant"
      description="Suggestions are drafts. Check facts, and never rely on invented sources or citations.">
      <Assistant
        onClose={requestClose}
        project={project}
        projectBusy={projectBusy}
        projectError={projectError}
        onRunProject={runProject}
        onPauseProject={() => { pauseRequested.current = true }}
        onDiscardProject={discardProject}
        {...props}
      />
    </Modal>
  )
}

function Assistant({
  selection, selectionHtml, getDocumentText, getDocumentHtml, onInsert, onReplace, onApplyEdit, onInsertImage, onSummaryDocument, onCopy, onClose, onAppend,
  project, projectBusy, projectError, onRunProject, onPauseProject, onDiscardProject,
}) {
  const [actionId, setActionId] = useState(selection ? 'improve' : 'draft')
  const [prompt, setPrompt] = useState(project?.prompt ?? '')
  const [targetPages, setTargetPages] = useState(project?.targetPages ?? 501)
  const [result, setResult] = useState('')
  const [imageResult, setImageResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [attachedReferences, setAttachedReferences] = useState([])
  const [referenceBusy, setReferenceBusy] = useState(false)
  const [referenceError, setReferenceError] = useState('')
  const referenceInput = useRef(null)

  const action = ACTIONS.find((a) => a.id === actionId)
  const hasSelection = Boolean(selection.trim())
  const source = hasSelection ? selection : getDocumentText()
  const sourceHtml = hasSelection ? selectionHtml : getDocumentHtml()
  const referenceText = referenceContextText(attachedReferences)
  const sourceLabel = hasSelection
    ? `your selected text (${countWords(selection)} words)`
    : source.trim() ? `the whole document (${countWords(source)} words)` : 'nothing yet: the document is empty'

  const generate = async () => {
    setError('')
    if ((action.needs === 'prompt' || actionId === 'edit') && !prompt.trim()) {
      setError(actionId === 'edit' ? 'Describe the changes you want the assistant to make.' : 'Tell the assistant what you want it to write.')
      return
    }
    if (action.needs === 'source' && !source.trim()) { setError('Write or select some text first.'); return }
    if (actionId === 'edit' && Math.max(source.length, sourceHtml.length) > 90_000) {
      setError('This document is too long to edit in one request. Select the section you want changed and try again.')
      return
    }
    if (actionId === 'long-project') {
      if (!Number.isInteger(targetPages) || targetPages < 1 || targetPages > 10000) {
        setError('Choose a target between 1 and 10,000 pages.')
        return
      }
      await onRunProject(prompt, targetPages, referenceText)
      return
    }
    setBusy(true)
    try {
      if (actionId === 'image') {
        const imagePrompt = hasSelection
          ? `Create a publication-ready illustration for this selected passage:\n${selection}\n\nVisual instructions: ${prompt}`
          : prompt
        setImageResult(await writingApi.generateImage(imagePrompt))
        return
      }
      setResult(await writingApi.suggest({
        action: actionId,
        prompt,
        sourceText: actionId === 'edit' ? '' : action.needs === 'source' || hasSelection ? source : '',
        sourceHtml: actionId === 'edit' ? sanitizeHtml(sourceHtml) : '',
        referenceText,
      }))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const uploadReferences = async (event) => {
    const files = Array.from(event.currentTarget.files ?? [])
    event.currentTarget.value = ''
    if (!files.length) return

    setReferenceBusy(true)
    setReferenceError('')
    const added = []
    const errors = []
    let remainingChars = MAX_REFERENCE_CONTEXT_CHARS - referenceText.length
    try {
      for (const file of files) {
        if (attachedReferences.length + added.length >= MAX_REFERENCE_FILES) {
          errors.push(`You can attach up to ${MAX_REFERENCE_FILES} sample files.`)
          break
        }
        if (file.size > MAX_REFERENCE_FILE_BYTES) {
          errors.push(`${file.name}: files must be 6 MB or smaller.`)
          continue
        }
        try {
          const reference = await writingApi.uploadReferenceFile({
            fileName: file.name,
            fileBase64: await fileToBase64(file),
          })
          const separatorLength = attachedReferences.length + added.length > 0 ? 2 : 0
          const contextLength = referenceContextText([reference]).length + separatorLength
          if (contextLength > remainingChars) {
            errors.push(`${file.name}: the combined reference text limit is ${MAX_REFERENCE_CONTEXT_CHARS.toLocaleString()} characters.`)
            continue
          }
          added.push(reference)
          remainingChars -= contextLength
        } catch (uploadError) {
          errors.push(`${file.name}: ${uploadError.message}`)
        }
      }
      if (added.length) setAttachedReferences((current) => [...current, ...added])
      setReferenceError(errors.join(' '))
    } finally {
      setReferenceBusy(false)
    }
  }

  return (
    <div className="writing-assistant">
      <fieldset className="wa-actions">
        <legend className="field-label">What would you like to do?</legend>
        <div className="wa-grid">
          {ACTIONS.map((a) => (
            <label key={a.id} className={`wa-action${a.id === actionId ? ' is-selected' : ''}`}>
              <input type="radio" name="wa-action" value={a.id} checked={a.id === actionId} onChange={() => { setActionId(a.id); setError(''); setResult(''); setImageResult(null) }} />
              <strong>{a.label}</strong><span>{a.help}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {action.needs === 'source' && <p className="wa-source">Working on <strong>{sourceLabel}</strong>.</p>}
      {actionId === 'edit' && <p className="field-hint">Ask for changes such as “bold the topic, make the heading 24 px, and add a comparison table.” Select text to limit the edit to that passage.</p>}
      <div className="wa-field">
        <label className="field-label" htmlFor="wa-prompt">
          {actionId === 'image' ? 'Image description' : action.needs === 'prompt' ? 'Instructions' : 'Extra instructions'}
          {action.needs !== 'prompt' && actionId !== 'image' && actionId !== 'edit' && <span className="field-optional">optional</span>}
        </label>
        <Textarea id="wa-prompt" rows={actionId === 'long-project' ? 4 : 3} value={prompt} maxLength={4000}
          disabled={actionId === 'long-project' && Boolean(project)}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={
            actionId === 'image' ? 'e.g. A clean labeled diagram of a suspension bridge, suitable for a research report'
              : actionId === 'edit' ? 'e.g. Bold the key topic, enlarge the heading to 24 px, and add a summary table'
                : action.needs === 'prompt' ? 'e.g. Write a 1,000-word essay on engineering, with an introduction, clear sections, and a conclusion'
                  : 'e.g. Keep it under 120 words'
          } />
      </div>

      {actionId !== 'image' && (
        <section className="wa-reference" aria-label="Sample project and reference documents">
          <div className="wa-reference-heading">
            <label className="field-label">Sample documents <span className="field-optional">optional</span></label>
            <Button size="sm" onClick={() => referenceInput.current?.click()} loading={referenceBusy}
              disabled={attachedReferences.length >= MAX_REFERENCE_FILES}>
              Attach samples
            </Button>
            <input ref={referenceInput} type="file" hidden multiple
              accept=".pdf,.docx,.txt,.md,.markdown,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
              onChange={uploadReferences} />
          </div>
          <p className="field-hint">Attach examples, assignment instructions, or references (PDF, DOCX, TXT, Markdown; up to 5 files, 6 MB each). Extracted text guides writing and is sent to Gemini when you generate; files are not saved.</p>
          {attachedReferences.length > 0 && (
            <ul className="wa-reference-list">
              {attachedReferences.map((reference, index) => (
                <li key={`${reference.fileName}-${index}`}>
                  <span><strong>{reference.fileName}</strong> · {reference.characters.toLocaleString()} characters{reference.truncated ? ' (truncated)' : ''}</span>
                  <button type="button" aria-label={`Remove ${reference.fileName}`} disabled={referenceBusy}
                    onClick={() => setAttachedReferences((current) => current.filter((_, itemIndex) => itemIndex !== index))}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
          {referenceError && <p className="form-error" role="alert">{referenceError}</p>}
        </section>
      )}

      {error && <p className="form-error" role="alert">{error}</p>}
      {actionId === 'image' && (
        <p className="field-hint">Select a passage to have the image illustrate it; the image will be inserted after your selection. Otherwise it uses the editor’s saved cursor position. Image generation uses your configured Gemini account and may incur charges.</p>
      )}
      {actionId === 'long-project' && (
        <section className="wa-project" aria-label="Long project generation">
          <TextField label="Target additional pages" type="number" min="1" max="10000" step="1"
            value={targetPages} disabled={Boolean(project)}
            onChange={(event) => setTargetPages(Number(event.target.value))} />
          <p className="field-hint">The AI builds the project in roughly three-page sections. Generation may take a long time; pause to keep progress and resume later.</p>
          {project && (
            <p className="wa-project-progress" role="status">
              {project.pagesAdded} of {project.targetPages} pages generated · section {Math.max(1, project.nextSection - 1)}
            </p>
          )}
          {project && !projectBusy && !projectError && project.pagesAdded < project.targetPages && (
            <p className="wa-source" role="status">Paused. Resume to generate the next section.</p>
          )}
          {projectError && <p className="form-error" role="alert">{projectError}</p>}
          <div className="wa-result-actions">
            {projectBusy
              ? <Button onClick={onPauseProject}>Pause after this section</Button>
            : <Button variant="primary" icon="assistant" onClick={generate} loading={busy} disabled={referenceBusy}>
                {project ? project.pagesAdded >= project.targetPages ? 'Target reached' : 'Resume project' : 'Start long project'}
              </Button>}
            {project && !projectBusy && <Button variant="ghost" onClick={onDiscardProject}>Discard progress</Button>}
          </div>
        </section>
      )}
      {actionId !== 'long-project' && (
        <div className="wa-run"><Button variant="primary" icon="assistant" onClick={generate} loading={busy} disabled={referenceBusy}>
          {actionId === 'image' ? imageResult ? 'Generate another' : 'Generate image' : result ? 'Regenerate' : 'Generate'}
        </Button></div>
      )}
      {projectBusy && <p className="wa-source" role="status">A section is being generated. The assistant stays open until you pause or generation finishes.</p>}

      {result && (
        <section className="wa-result" aria-label="Suggested text">
          {actionId === 'edit'
            ? <div className="wa-edit-preview" aria-label="Formatted edit preview" dangerouslySetInnerHTML={{ __html: aiContentToHtml(result) }} />
            : <>
              <label className="field-label" htmlFor="wa-result">Suggestion <span className="field-optional">you can edit it before using it</span></label>
              <Textarea id="wa-result" rows={9} value={result} onChange={(e) => setResult(e.target.value)} />
            </>}
          <div className="wa-result-actions">
            {actionId === 'edit'
              ? <Button variant="primary" onClick={() => { onApplyEdit(aiContentToHtml(result), hasSelection); onClose() }}>
                Apply edits to {hasSelection ? 'selection' : 'document'}
              </Button>
              : <Button variant="primary" onClick={() => { onInsert(result); onClose() }}>Insert into document</Button>}
            {actionId !== 'edit' && hasSelection && <Button onClick={() => { onReplace(result); onClose() }}>Replace selection</Button>}
            {actionId === 'summarize' && <Button onClick={() => { onSummaryDocument(result); onClose() }}>Save as new document</Button>}
            <Button variant="ghost" icon="copy" onClick={() => onCopy(result)}>Copy</Button>
          </div>
        </section>
      )}
      {imageResult && (
        <section className="wa-result" aria-label="Generated image">
          <label className="field-label">Generated image <span className="field-optional">review it, then insert at the saved cursor</span></label>
          <img className="wa-image-preview" src={imageResult.src} alt={imageResult.alt} />
          <div className="wa-result-actions">
            <Button variant="primary" onClick={() => { onInsertImage(imageResult); onClose() }}>Insert image into document</Button>
          </div>
        </section>
      )}
    </div>
  )
}
