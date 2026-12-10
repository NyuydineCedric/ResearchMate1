import { useEffect, useRef } from 'react'
import Button from '../../components/ui/Button/Button'
import Icon from '../../components/ui/Icon/Icon'
import { Markdown } from '../../components/ui/Markdown/Markdown'
import { relativeTime } from '../../utils/format'
import './ChatThread.css'

const SUGGESTIONS = [
  'Help me turn my topic into a focused research question.',
  'Which research design suits a student survey about study habits?',
  'Explain the difference between correlation and causation with an example.',
  'What should I include in a literature review for my project?',
]

function Message({ message, onCopy }) {
  const mine = message.role === 'user'
  return (
    <div className={`message message-${message.role}`}>
      {!mine && <span className="message-avatar" aria-hidden="true"><Icon name="assistant" size={16} /></span>}
      <div className="message-bubble">
        {mine ? <p className="message-text">{message.content}</p> : <Markdown text={message.content} />}
        <div className="message-foot">
          <span>{mine ? 'You' : 'Assistant'}{message.createdAt && ` · ${relativeTime(message.createdAt)}`}</span>
          {!mine && (
            <button type="button" onClick={() => onCopy(message.content)} aria-label="Copy answer">
              <Icon name="copy" size={14} /> Copy
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function ThreadError({ children }) {
  return <p className="thread-error" role="alert"><Icon name="warning" size={16} /> {children}</p>
}

export default function ChatThread({ messages, sending, error, onPrompt, onCopy, loading }) {
  const endRef = useRef(null)
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages.length, sending])

  if (loading) {
    return <div className="thread thread-center"><span className="typing"><i /><i /><i /></span></div>
  }

  if (!messages.length && !sending) {
    return (
      <div className="thread thread-center">
        <div className="thread-intro">
          <span className="thread-intro-icon"><Icon name="assistant" size={22} /></span>
          <h2>What are you working on?</h2>
          <p>Ask about methods, statistics, structure or your saved project. Answers are grounded in the project you choose.</p>
          <ul className="suggestions">
            {SUGGESTIONS.map((text) => (
              <li key={text}><Button onClick={() => onPrompt(text)}>{text}</Button></li>
            ))}
          </ul>
          {error && <ThreadError>{error}</ThreadError>}
        </div>
      </div>
    )
  }

  return (
    <div className="thread" role="log" aria-live="polite" aria-label="Conversation">
      {messages.map((m) => <Message key={m.id} message={m} onCopy={onCopy} />)}
      {sending && (
        <div className="message message-assistant">
          <span className="message-avatar" aria-hidden="true"><Icon name="assistant" size={16} /></span>
          <div className="message-bubble"><span className="typing" role="status" aria-label="The assistant is writing"><i /><i /><i /></span></div>
        </div>
      )}
      {error && <ThreadError>{error}</ThreadError>}
      <div ref={endRef} />
    </div>
  )
}
