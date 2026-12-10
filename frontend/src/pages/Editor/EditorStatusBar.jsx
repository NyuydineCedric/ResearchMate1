import { pluralize } from '../../utils/format'
import './EditorStatusBar.css'

export default function EditorStatusBar({ words, chars, pages, caretPage, pageLabel, orientation }) {
  return (
    <footer className="editor-status">
      <span>{pluralize(words, 'word')}</span>
      <span>{chars.toLocaleString()} characters</span>
      <span className="editor-status-spacer" />
      <span title="Pages are separated in the editor. Export may reflow content for the selected format.">
        {pageLabel} · {orientation} · Page {Math.min(caretPage, pages)} of {pages}
      </span>
    </footer>
  )
}
