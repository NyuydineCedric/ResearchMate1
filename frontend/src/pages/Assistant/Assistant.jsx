import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { assistantApi } from '../../api'
import Button from '../../components/ui/Button/Button'
import { SelectField, Textarea } from '../../components/ui/Field/Field'
import Icon from '../../components/ui/Icon/Icon'
import PageHeader from '../../components/ui/PageHeader/PageHeader'
import { useProjects } from '../../context/ProjectsContext'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../hooks/useConfirm'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useFetch } from '../../hooks/useFetch'
import ChatThread from './ChatThread'
import ConversationList from './ConversationList'
import './Assistant.css'

const MAX_LENGTH = 4000

export default function Assistant() {
  useDocumentTitle('AI assistant')
  const [searchParams] = useSearchParams()
  const requestedProjectId = Number(searchParams.get('projectId'))
  const initialProjectId = Number.isSafeInteger(requestedProjectId) && requestedProjectId > 0
    ? requestedProjectId
    : null
  const requestedConversationId = Number(searchParams.get('conversationId'))
  const initialConversationId = Number.isSafeInteger(requestedConversationId) && requestedConversationId > 0
    ? requestedConversationId
    : null
  const toast = useToast()
  const { projects } = useProjects()
  const [confirm, confirmDialog] = useConfirm()
  const [activeId, setActiveId] = useState(null)
  const [activeConversation, setActiveConversation] = useState(null)
  const [messages, setMessages] = useState([])
  const [threadLoading, setThreadLoading] = useState(false)
  const [draftProjectId, setDraftProjectId] = useState(initialProjectId)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const composer = useRef(null)
  const { data: conversations, loading: listLoading, reload: reloadList } = useFetch(
    () => assistantApi.conversations(draftProjectId),
    [draftProjectId],
    { initialData: [] },
  )

  const open = useCallback(async (id) => {
    setActiveId(id)
    setError('')
    setThreadLoading(true)
    try {
      const result = await assistantApi.conversation(id)
      setActiveConversation(result.conversation)
      setMessages(result.messages)
      setDraftProjectId(result.conversation.projectId)
    } catch (err) {
      toast.error(err.message)
      setActiveId(null)
    } finally {
      setThreadLoading(false)
    }
  }, [toast])

  useEffect(() => {
    if (initialConversationId) open(initialConversationId)
  }, [initialConversationId, open])

  const startNew = () => {
    setActiveId(null)
    setActiveConversation(null)
    setMessages([])
    setError('')
    composer.current?.focus()
  }

  const send = async (override) => {
    const question = (override ?? text).trim()
    if (!question || sending) return
    setSending(true)
    setError('')
    setText('')
    const optimistic = { id: `pending-${Date.now()}`, role: 'user', content: question, createdAt: new Date().toISOString() }
    setMessages((current) => [...current, optimistic])
    let createdHere = false
    try {
      let id = activeId
      if (id === null) {
        createdHere = true
        const created = await assistantApi.create({ projectId: draftProjectId })
        id = created.conversation.id
        setActiveId(id)
        setActiveConversation(created.conversation)
      }
      const result = await assistantApi.send(id, question)
      setActiveConversation(result.conversation)
      setMessages(result.messages)
      reloadList({ silent: true })
    } catch (err) {
      // Roll back the optimistic message and give the text back so nothing is lost.
      setMessages((current) => current.filter((m) => m.id !== optimistic.id))
      setText(question)
      setError(err.message)
      if (createdHere) reloadList({ silent: true })
    } finally {
      setSending(false)
    }
  }

  const remove = async (conversation) => {
    const ok = await confirm({ title: 'Delete this conversation?', message: `“${conversation.title}” and its messages will be permanently removed.`, confirmLabel: 'Delete', danger: true })
    if (!ok) return
    try {
      await assistantApi.remove(conversation.id)
      if (conversation.id === activeId) startNew()
      reloadList({ silent: true })
      toast.success('Conversation deleted.')
    } catch (err) {
      toast.error(err.message)
    }
  }

  const copy = async (content) => {
    try { await navigator.clipboard.writeText(content); toast.success('Answer copied.') }
    catch { toast.error('Your browser blocked copying.') }
  }

  useEffect(() => { composer.current?.focus() }, [activeId])

  const onKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      send()
    }
  }

  const contextLabel = activeId
    ? activeConversation?.projectTitle ?? 'Workspace documents only'
    : projects.find((p) => p.id === draftProjectId)?.title ?? 'Workspace documents only'

  return (
    <div className="assistant-page">
      <PageHeader title="AI assistant" subtitle="Ask research questions and keep the conversation. Answers draw on the project you choose." />

      <div className="assistant-layout">
        <aside className="assistant-side">
          <ConversationList conversations={conversations} loading={listLoading} activeId={activeId} onSelect={open} onNew={startNew} onDelete={remove} />
        </aside>

        <section className="assistant-chat" aria-label="Chat">
          <header className="assistant-chat-head">
            {activeId === null ? (
              <SelectField label="Use context from" value={draftProjectId ?? ''} className="assistant-project"
                onChange={(e) => setDraftProjectId(e.target.value ? Number(e.target.value) : null)}
                hint={undefined}>
                <option value="">Workspace documents only</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </SelectField>
            ) : (
              <p className="assistant-context"><Icon name="projects" size={16} /> Context: <strong>{contextLabel}</strong></p>
            )}
          </header>

          <ChatThread messages={messages} sending={sending} error={error} loading={threadLoading} onPrompt={send} onCopy={copy} />

          <div className="composer">
            <Textarea ref={composer} rows={2} value={text} maxLength={MAX_LENGTH} aria-label="Message the assistant"
              placeholder="Ask about methodology, your research question, statistics…" onChange={(e) => setText(e.target.value)} onKeyDown={onKeyDown} />
            <div className="composer-foot">
              <span className="composer-hint">Enter to send · Shift+Enter for a new line{text.length > MAX_LENGTH * 0.8 && ` · ${text.length}/${MAX_LENGTH}`}</span>
              <Button variant="primary" icon="send" onClick={() => send()} loading={sending} disabled={!text.trim()}>Send</Button>
            </div>
            <p className="composer-note">Your message and the selected project’s notes, matching documents and data summaries are sent to Google Gemini. Verify claims and citations before using them.</p>
          </div>
        </section>
      </div>
      {confirmDialog}
    </div>
  )
}
