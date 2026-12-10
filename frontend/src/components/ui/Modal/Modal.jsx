import { useEffect, useId, useRef } from 'react'
import { IconButton } from '../Button/Button'
import './Modal.css'

/**
 * Accessible modal built on the native <dialog>: focus trap, Esc to close and inert background
 * come from the browser. Children are only mounted while open, so forms reset on every open.
 *
 * size: sm | md | lg
 */
export default function Modal({ open, onClose, title, description, size = 'md', children, footer, className = '' }) {
  const ref = useRef(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className={`modal modal-${size} ${className}`.trim()}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault()
        onClose?.()
      }}
      onMouseDown={(event) => {
        // Clicking the dimmed backdrop (the dialog element itself) closes the modal.
        if (event.target === ref.current) onClose?.()
      }}
    >
      {open && (
        <div className="modal-surface">
          <header className="modal-header">
            <div>
              <h2 id={titleId}>{title}</h2>
              {description && <p className="modal-description">{description}</p>}
            </div>
            <IconButton icon="close" label="Close" onClick={onClose} />
          </header>
          <div className="modal-body">{children}</div>
          {footer && <footer className="modal-footer">{footer}</footer>}
        </div>
      )}
    </dialog>
  )
}
